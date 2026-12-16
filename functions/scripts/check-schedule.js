#!/usr/bin/env node
/**
 * Nightly schedule check (#155): verifies feed/<today> and feed/<tomorrow> (America/New_York) exist and look
 * sane, and that the 4-hourly sync refreshed today's doc recently. Prints a status line per day; on any
 * problem posts one high-priority alert to NOTIFY_WEBHOOK and exits 1. Silence means healthy.
 *
 * Run: node functions/scripts/check-schedule.js
 * Env: GOOGLE_APPLICATION_CREDENTIALS (read-only service account) or FIRESTORE_EMULATOR_HOST;
 *      GCLOUD_PROJECT (default paras-293d5); CHECK_DATE=YYYYMMDD to pretend "today" is another day;
 *      MAX_AGE_HOURS (default 12); NOTIFY_WEBHOOK, NOTIFY_FORMAT (ntfy|json), NOTIFY_TOKEN, RUN_URL.
 * Alert-only mode (used by the workflow's failure step): node check-schedule.js --alert "<title>" "<message>"
 *
 * Lives in functions/ so require('firebase-admin') resolves from functions/node_modules.
 */
const fs = require('fs');

const NYC_TIMEZONE = 'America/New_York';
const DEFAULT_PROJECT = 'paras-293d5';
const DEFAULT_MAX_AGE_HOURS = 12;
const NOTIFIED_MARKER = '/tmp/schedule-check-notified';

const etDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: NYC_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** YYYYMMDD of the New York calendar day containing `date` */
function etDateId(date) {
  return etDateFormat.format(date).replace(/-/g, '');
}

function idToUTCDate(id) {
  return new Date(Date.UTC(Number(id.slice(0, 4)), Number(id.slice(4, 6)) - 1, Number(id.slice(6, 8))));
}

function addDays(id, days) {
  const d = idToUTCDate(id);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

/** The sync never writes a Sunday doc (isValidASPItem drops "Sundays" items), so a missing Sunday is expected */
function isSunday(id) {
  return idToUTCDate(id).getUTCDay() === 0;
}

function pretty(id) {
  return `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}`;
}

/** Firestore Timestamp (or Date) to Date; null for anything else */
function toDate(value) {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  if (value && typeof value.toDate === 'function') {
    return value.toDate();
  }
  return null;
}

/**
 * Pure check of today's and tomorrow's feed docs.
 * @param {{ todayId: string, docs: Record<string, object|undefined>, now: Date, maxAgeHours?: number }} input
 * @returns {{ dateId: string, title: string, message: string }[]} problems; empty when healthy
 */
function checkDays({ todayId, docs, now, maxAgeHours = DEFAULT_MAX_AGE_HOURS }) {
  const problems = [];
  const ids = [todayId, addDays(todayId, 1)];

  ids.forEach((id, index) => {
    const doc = docs[id];
    const label = pretty(id);

    if (!doc) {
      if (!isSunday(id)) {
        problems.push({
          dateId: id,
          title: `Paras: no schedule entry for ${label}`,
          message: `feed/${id} does not exist, so the app shows nothing for ${label}. Check the getASPDataScheduled / getASPMonthScheduled logs.`
        });
      }
      return;
    }

    const reasons = [];
    const date = toDate(doc.date);
    if (!date) {
      reasons.push('`date` is missing or not a timestamp');
    } else if (etDateId(date) !== id) {
      reasons.push(`\`date\` is ${date.toISOString()}, which is ${pretty(etDateId(date))} in New York`);
    }
    if (typeof doc.text !== 'string' || doc.text.trim() === '') {
      reasons.push('`text` is empty');
    }
    if (reasons.length) {
      problems.push({
        dateId: id,
        title: `Paras: malformed schedule entry for ${label}`,
        message: `feed/${id}: ${reasons.join('; ')}.`
      });
    }

    // getASPDataScheduled rewrites today's doc every 4 hours; Sundays have no doc for it to refresh
    if (index === 0 && !isSunday(id)) {
      const created = toDate(doc.created);
      const ageHours = created ? (now.getTime() - created.getTime()) / 3_600_000 : Infinity;
      if (ageHours > maxAgeHours) {
        problems.push({
          dateId: id,
          title: 'Paras: feed sync stale',
          message: created
            ? `feed/${id} was last written ${created.toISOString()} (${Math.floor(ageHours)}h ago; the sync runs every 4h). ` +
              'Check getASPDataScheduled logs; after any ASP_API_KEY change the functions must be redeployed.'
            : `feed/${id} has no \`created\` timestamp, so sync freshness can't be checked.`
        });
      }
    }
  });

  return problems;
}

/**
 * Post an alert the same way scripts/release-tag.sh notify() does. Never throws.
 * @returns {Promise<boolean>} true when the webhook accepted it
 */
async function notify(title, message, env = process.env) {
  if (!env.NOTIFY_WEBHOOK) {
    return false;
  }
  const url = env.RUN_URL || '';
  const headers = {};
  if (env.NOTIFY_TOKEN) {
    headers.Authorization = `Bearer ${env.NOTIFY_TOKEN}`;
  }
  let body;
  if ((env.NOTIFY_FORMAT || 'ntfy') === 'ntfy') {
    headers.Title = title; // header values must stay ASCII
    headers.Priority = 'high';
    if (url) {
      headers.Click = url;
    }
    body = message;
  } else {
    headers['Content-Type'] = 'application/json';
    const line = `${title}: ${message}`;
    body = JSON.stringify({ title, message, text: line, content: line, url, priority: 'high' });
  }
  try {
    const res = await fetch(env.NOTIFY_WEBHOOK, { method: 'POST', headers, body, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      const text = (await res.text()).slice(0, 200).replace(/\n/g, ' ');
      console.error(`[notify] FAILED HTTP ${res.status} posting to NOTIFY_WEBHOOK (check URL/auth): ${text}`);
      return false;
    }
    fs.writeFileSync(NOTIFIED_MARKER, `${title}\n`);
    return true;
  } catch (error) {
    console.error(`[notify] FAILED posting to NOTIFY_WEBHOOK: ${error.message}`);
    return false;
  }
}

async function readDocs(ids, env) {
  // Required lazily so --alert works even when npm ci failed
  const { initializeApp } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  initializeApp({ projectId: env.GCLOUD_PROJECT || DEFAULT_PROJECT });
  const db = getFirestore();
  const snaps = await db.getAll(...ids.map(id => db.doc(`feed/${id}`)));
  return Object.fromEntries(snaps.filter(snap => snap.exists).map(snap => [snap.id, snap.data()]));
}

function describe(id, doc) {
  if (!doc) {
    return `feed/${id}: missing${isSunday(id) ? ' (Sunday, expected)' : ''}`;
  }
  const created = toDate(doc.created);
  return `feed/${id}: active=${doc.active} metered=${doc.metered} created=${created ? created.toISOString() : '?'} text="${doc.text}"`;
}

async function main(argv = process.argv.slice(2), env = process.env) {
  if (argv[0] === '--alert') {
    const ok = await notify(argv[1] || 'Paras: schedule check failed', argv[2] || '', env);
    console.log(ok ? 'Alert posted.' : 'Alert not posted.');
    return 0;
  }

  const now = new Date();
  const todayId = env.CHECK_DATE || etDateId(now);
  if (!/^\d{8}$/.test(todayId)) {
    console.error(`CHECK_DATE must be YYYYMMDD (got "${todayId}")`);
    return 2;
  }
  const maxAgeHours = env.MAX_AGE_HOURS ? Number(env.MAX_AGE_HOURS) : DEFAULT_MAX_AGE_HOURS;
  const ids = [todayId, addDays(todayId, 1)];

  let problems;
  try {
    const docs = await readDocs(ids, env);
    ids.forEach(id => console.log(describe(id, docs[id])));
    problems = checkDays({ todayId, docs, now, maxAgeHours });
  } catch (error) {
    problems = [{ dateId: todayId, title: 'Paras: schedule check could not read Firestore', message: error.message }];
  }

  if (!problems.length) {
    console.log('Schedule check passed.');
    return 0;
  }

  problems.forEach(p => console.error(`::error::${p.title}: ${p.message}`));
  const [first] = problems;
  const title = problems.length > 1 ? `${first.title} (+${problems.length - 1} more)` : first.title;
  const message = problems.map(p => (problems.length > 1 ? `${p.title}: ${p.message}` : p.message)).join('\n');
  await notify(title, env.RUN_URL ? `${message}\n${env.RUN_URL}` : message, env);
  return 1;
}

if (require.main === module) {
  // Explicit exit: the Firestore client keeps a channel open that would otherwise hold the process
  main().then(code => process.exit(code), error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { checkDays, etDateId, addDays, isSunday, notify };
