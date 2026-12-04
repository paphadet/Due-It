import { config } from '../config.js';

// Dates without a time are ISO strings ("2026-12-31"), so they compare
// correctly as strings. All "today" logic uses the app time zone.

const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The calendar date of an instant in the app time zone. */
export function localDate(instant = new Date(), timeZone = config.timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(instant));
}

export const todayISO = (now = new Date()) => localDate(now);

const toUTC = (iso) => Date.parse(`${iso}T00:00:00Z`);

export function addDays(iso, days) {
  return new Date(toUTC(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from b to a (a − b). */
export function diffDays(a, b) {
  return Math.round((toUTC(a) - toUTC(b)) / DAY_MS);
}

/** Number of calendar days a range covers, counting both ends (1–18 Sep = 18). */
export const durationDays = (start, end) => diffDays(end, start) + 1;

/** "2026-09" → { from: "2026-09-01", to: "2026-09-30" } */
export function monthBounds(month) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}

export function eachDay(from, to) {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

/** "2026-12-12" → "12 Dec 2026" */
export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** An instant → "12 Dec 2026, 06:00 AM" in the app time zone. */
export function formatDateTime(instant) {
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: config.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(instant));
  return `${formatDate(localDate(instant))}, ${time}`;
}
