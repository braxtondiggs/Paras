import { Timestamp } from 'firebase-admin/firestore';

interface Problem {
  dateId: string;
  title: string;
  message: string;
}

interface CheckSchedule {
  checkDays(input: {
    todayId: string;
    docs: Record<string, object | undefined>;
    now: Date;
    maxAgeHours?: number;
  }): Problem[];
  etDateId(date: Date): string;
}

// Plain JS script (scripts/ is outside the TS build), so it is loaded untyped
const { checkDays, etDateId } = require('../../scripts/check-schedule') as CheckSchedule;

const NOW = new Date('2026-12-16T11:30:00Z'); // 6:30 AM EST, when the workflow runs

/** A healthy feed doc as the sync writes it: date at 05:00Z on that day */
function feedDoc(id: string, created: Date | string = '2026-12-16T09:00:00Z', overrides: object = {}) {
  return {
    active: true,
    created: typeof created === 'string' ? new Date(created) : created,
    date: new Date(`${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}T05:00:00Z`),
    text: 'Alternate side parking and meters are in effect.',
    ...overrides
  };
}

describe('checkDays', () => {
  it('passes when today and tomorrow exist and today was refreshed recently', () => {
    const docs = { '20261216': feedDoc('20261216'), '20261217': feedDoc('20261217') };
    expect(checkDays({ todayId: '20261216', docs, now: NOW })).toEqual([]);
  });

  it('accepts Firestore Timestamps', () => {
    const docs = {
      '20261216': { ...feedDoc('20261216'), date: Timestamp.fromDate(new Date('2026-12-16T05:00:00Z')), created: Timestamp.fromDate(new Date('2026-12-16T09:00:00Z')) },
      '20261217': feedDoc('20261217')
    };
    expect(checkDays({ todayId: '20261216', docs, now: NOW })).toEqual([]);
  });

  it('flags a missing weekday', () => {
    const problems = checkDays({ todayId: '20261216', docs: { '20261216': feedDoc('20261216') }, now: NOW });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ dateId: '20261217', title: 'Paras: no schedule entry for 2026-12-17' });
  });

  it('expects no doc on Sundays', () => {
    // Saturday: tomorrow is Sunday
    expect(checkDays({ todayId: '20261219', docs: { '20261219': feedDoc('20261219', '2026-12-19T09:00:00Z') }, now: new Date('2026-12-19T11:30:00Z') })).toEqual([]);
    // Sunday: today is missing, and there is nothing to check for staleness
    expect(checkDays({ todayId: '20261220', docs: { '20261221': feedDoc('20261221', '2026-12-01T00:00:00Z') }, now: new Date('2026-12-20T11:30:00Z') })).toEqual([]);
  });

  it('still validates a Sunday doc that exists', () => {
    const docs = { '20261219': feedDoc('20261219', '2026-12-19T09:00:00Z'), '20261220': feedDoc('20261220', undefined, { text: '  ' }) };
    const problems = checkDays({ todayId: '20261219', docs, now: new Date('2026-12-19T11:30:00Z') });
    expect(problems).toEqual([expect.objectContaining({ title: 'Paras: malformed schedule entry for 2026-12-20' })]);
    expect(problems[0]?.message).toContain('`text` is empty');
  });

  it('flags a date that falls on another New York day', () => {
    // 03:00Z on the 17th is still the 16th in New York
    const docs = { '20261216': feedDoc('20261216'), '20261217': feedDoc('20261217', undefined, { date: new Date('2026-12-17T03:00:00Z') }) };
    const problems = checkDays({ todayId: '20261216', docs, now: NOW });
    expect(problems).toHaveLength(1);
    expect(problems[0]?.message).toContain('2026-12-16 in New York');
  });

  it('flags a missing date field', () => {
    const docs = { '20261216': feedDoc('20261216', undefined, { date: '2026-12-16' }), '20261217': feedDoc('20261217') };
    expect(checkDays({ todayId: '20261216', docs, now: NOW })[0]?.message).toContain('`date` is missing or not a timestamp');
  });

  describe('staleness', () => {
    const tomorrow = feedDoc('20261217');

    it('flags today when the sync has not rewritten it within maxAgeHours', () => {
      const docs = { '20261216': feedDoc('20261216', '2026-12-15T22:29:00Z'), '20261217': tomorrow }; // 13h old
      const problems = checkDays({ todayId: '20261216', docs, now: NOW });
      expect(problems).toEqual([expect.objectContaining({ title: 'Paras: feed sync stale' })]);
      expect(problems[0]?.message).toContain('13h ago');
    });

    it('passes a 3h-old doc and honours a custom threshold', () => {
      const docs = { '20261216': feedDoc('20261216', '2026-12-16T08:30:00Z'), '20261217': tomorrow };
      expect(checkDays({ todayId: '20261216', docs, now: NOW })).toEqual([]);
      expect(checkDays({ todayId: '20261216', docs, now: NOW, maxAgeHours: 2 })).toHaveLength(1);
    });

    it('only checks today, not tomorrow', () => {
      const docs = { '20261216': feedDoc('20261216'), '20261217': feedDoc('20261217', '2026-11-01T00:00:00Z') };
      expect(checkDays({ todayId: '20261216', docs, now: NOW })).toEqual([]);
    });

    it('flags a doc with no created timestamp', () => {
      const docs = { '20261216': feedDoc('20261216', undefined, { created: undefined }), '20261217': tomorrow };
      expect(checkDays({ todayId: '20261216', docs, now: NOW })[0]?.message).toContain('no `created` timestamp');
    });
  });
});

describe('etDateId', () => {
  it('uses the New York calendar day, not UTC', () => {
    expect(etDateId(new Date('2026-12-17T03:00:00Z'))).toBe('20261216');
    expect(etDateId(new Date('2026-12-17T05:00:00Z'))).toBe('20261217');
    expect(etDateId(new Date('2026-07-04T03:59:00Z'))).toBe('20260703'); // EDT
  });
});
