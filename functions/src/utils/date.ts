import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';

import { NYC_TIMEZONE } from '../config/constants';
import { DateRange } from '../types';

// Initialize dayjs plugins
dayjs.extend(customParseFormat);
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

/**
 * Get formatted date ID for ASP data (YYYYMMDD format)
 */
export function getFormattedDateID(action: 'today' | 'nextDay'): string {
  const daysToAdd = action === 'today' ? 0 : 1;
  return dayjs().add(daysToAdd, 'day').format('YYYYMMDD');
}

/**
 * Parse ASP date ID to a standardized date
 */
export function parseASPDate(dateId: string): Date {
  return dayjs.utc(dateId, 'YYYYMMDD')
    .add(5, 'hours') // matches the 05:00Z the feed collection has always stored
    .toDate();
}

/**
 * Generate date ranges for monthly ASP data fetching: one range per calendar month,
 * from the current month through the 13th month after it. The NYC calendar API returns
 * at most ~45 days per request, so a range must not span more than one month.
 */
export function generateMonthlyDateRanges(): DateRange[] {
  const firstMonth = dayjs().startOf('month');

  return Array.from({ length: 14 }, (_, i) => {
    const month = firstMonth.add(i, 'month');

    return {
      start: month.format('YYYY-MM-DD'),
      end: month.endOf('month').format('YYYY-MM-DD')
    };
  });
}

/**
 * Check if custom notification time is currently active
 */
export function isCustomNotificationActive(customTime: string): boolean {
  const notificationTime = dayjs.tz(
    `${dayjs().format('MM/DD/YYYY')} ${customTime}`,
    'MM/DD/YYYY HH:mm',
    NYC_TIMEZONE
  );

  const now = dayjs().tz(NYC_TIMEZONE);
  const windowEnd = now.add(15, 'minute');

  return notificationTime.isSameOrAfter(now) &&
         notificationTime.isSameOrBefore(windowEnd);
}

/**
 * Get current date in NYC timezone
 */
export function getNYCDate(): dayjs.Dayjs {
  return dayjs().tz(NYC_TIMEZONE);
}

/**
 * Get the NYC hour of a time (default now) in the 'H:00' form of NotificationType, e.g. '9:00'
 */
export function getNYCHour(time?: string): string {
  return dayjs(time).tz(NYC_TIMEZONE).format('H:00');
}

/**
 * Format date for API requests
 */
export function formatDateForAPI(date?: string): string {
  return date ?? dayjs().format('YYYY-MM-DD');
}