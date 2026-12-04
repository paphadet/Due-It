import { addMonths, differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from 'date-fns';

// Dates without a time come from the API as "2026-12-31". parseISO reads
// them as local midnight, so they never shift a day. Gregorian calendar
// (ค.ศ.) everywhere.

export const parseDate = (iso: string) => parseISO(iso);

/** "12 Dec 2026" */
export const formatDate = (iso: string | null | undefined) => (iso ? format(parseISO(iso), 'd MMM yyyy') : '—');

/** "12 Dec" */
export const formatShortDate = (iso: string | null | undefined) => (iso ? format(parseISO(iso), 'd MMM') : '—');

/** "1 Sep – 18 Sep" */
export const formatRange = (start: string, end: string) => `${formatShortDate(start)} – ${formatShortDate(end)}`;

/** "06:00 AM" from an ISO instant */
export const formatTime = (instant: string) => format(new Date(instant), 'hh:mm a');

/** "06:00 AM - 07:00 AM" */
export const formatTimeRange = (start: string, end: string) => `${formatTime(start)} - ${formatTime(end)}`;

/** The local calendar date of an instant: "2026-12-12" */
export const localDate = (instant: string | Date) => format(new Date(instant), 'yyyy-MM-dd');

export const todayISO = () => format(new Date(), 'yyyy-MM-dd');

export const currentMonth = () => format(new Date(), 'yyyy-MM');

/** "2026-09" → "September 2026" */
export const formatMonth = (month: string) => format(parseISO(`${month}-01`), 'MMMM yyyy');

export const shiftMonth = (month: string, by: number) => format(addMonths(parseISO(`${month}-01`), by), 'yyyy-MM');

export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(a), parseISO(b));

export const timeAgo = (instant: string) => {
  const ms = Date.now() - new Date(instant).getTime();
  if (ms < 60_000) return 'just now';
  return `${formatDistanceToNowStrict(new Date(instant))} ago`;
};

/** Combines a date input ("2026-12-12") and a time input ("09:00") into an ISO instant. */
export const toInstant = (date: string, time: string) => new Date(`${date}T${time}`).toISOString();

/** "09:00" from an ISO instant, for <input type="time"> */
export const toTimeInput = (instant: string) => format(new Date(instant), 'HH:mm');
