import { env } from '../config/env.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Rental dates are calendar days. They are stored as UTC midnight so that
 * comparisons are not affected by server or browser time zones.
 */
export function parseDay(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  // Reject impossible dates such as 2026-02-31 (JS would roll them over).
  if (date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

export function formatDay(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/** Today's calendar date in the app's time zone, as UTC midnight. */
export function today() {
  const str = new Intl.DateTimeFormat('en-CA', {
    timeZone: env.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parseDay(str);
}

/** Rental duration in days; start and end dates are both included. */
export function rentalDays(start, end) {
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}
