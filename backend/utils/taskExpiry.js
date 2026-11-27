/**
 * taskExpiry.js — Shared backend utility for deadline-based task expiry.
 *
 * Rules:
 * - A task with a deadline on day D remains active throughout all of day D
 *   in the application's timezone (`Asia/Kolkata` by default).
 * - Starting day D+1 at 00:00:00.000 (`Asia/Kolkata`), the task is expired.
 * - Expired tasks are excluded from active Job Seeker listings and actions,
 *   while their MongoDB records remain intact for history and reporting.
 */

export const DEFAULT_EXPIRY_TIMEZONE = 'Asia/Kolkata';

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the calendar date string (`YYYY-MM-DD`) of `date` in `timeZone`.
 */
export function getDateKeyInTimeZone(date = new Date(), timeZone = DEFAULT_EXPIRY_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Returns the UTC timestamp corresponding to `00:00:00.000` on `dateKey` (`YYYY-MM-DD`)
 * in the specified IANA `timeZone`.
 */
export function startOfDayInTimeZone(dateKey, timeZone = DEFAULT_EXPIRY_TIMEZONE) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utcMidnight = Date.UTC(year, month - 1, day, 0, 0, 0, 0);

  // Format utcMidnight in the target timezone to determine the offset
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(utcMidnight));

  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const tzHour = map.hour === '24' ? 0 : Number(map.hour);
  const tzAsUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    tzHour,
    Number(map.minute),
    Number(map.second),
    0
  );
  const offsetMs = tzAsUtc - utcMidnight;
  return new Date(utcMidnight - offsetMs);
}

/**
 * Returns the earliest `deadline` Date considered active (not expired) at `now`.
 * Any task with `deadline < threshold` is expired.
 */
export function getActiveDeadlineThreshold(now = new Date(), timeZone = DEFAULT_EXPIRY_TIMEZONE) {
  const todayKey = getDateKeyInTimeZone(now, timeZone);
  return startOfDayInTimeZone(todayKey, timeZone);
}

/**
 * Normalizes a task deadline (Date, ISO string, or YYYY-MM-DD date-only string)
 * into a Date instance without UTC-shift surprises on date-only strings.
 */
export function parseTaskDeadline(deadline, timeZone = DEFAULT_EXPIRY_TIMEZONE) {
  if (!deadline) return null;
  if (deadline instanceof Date) {
    return Number.isNaN(deadline.getTime()) ? null : deadline;
  }
  if (typeof deadline === 'string') {
    const trimmed = deadline.trim();
    if (DATE_ONLY_RE.test(trimmed)) {
      return startOfDayInTimeZone(trimmed, timeZone);
    }
  }
  const parsed = new Date(deadline);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Returns true if the given task (or deadline value) has expired as of `now`.
 */
export function isTaskExpired(taskOrDeadline, now = new Date(), timeZone = DEFAULT_EXPIRY_TIMEZONE) {
  const rawDeadline =
    taskOrDeadline && typeof taskOrDeadline === 'object' && !(taskOrDeadline instanceof Date)
      ? taskOrDeadline.deadline
      : taskOrDeadline;

  const deadlineDate = parseTaskDeadline(rawDeadline, timeZone);
  if (!deadlineDate) return false;

  const threshold = getActiveDeadlineThreshold(now, timeZone);
  return deadlineDate.getTime() < threshold.getTime();
}

/**
 * MongoDB filter fragment matching tasks that are Open and not expired.
 */
export function buildActiveOpenTaskFilter(now = new Date(), timeZone = DEFAULT_EXPIRY_TIMEZONE) {
  return {
    status: 'Open',
    deadline: { $gte: getActiveDeadlineThreshold(now, timeZone) },
  };
}

