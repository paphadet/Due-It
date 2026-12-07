import { addMonths, differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from 'date-fns';

// ฟังก์ชันช่วยจัดรูปแบบวันที่และเวลา
// วันที่ที่ไม่มีเวลาจะมาจาก API เป็น "2026-12-31" parseISO อ่านเป็นเที่ยงคืนตามเวลาเครื่อง จึงไม่เลื่อนวัน
// ใช้ปี ค.ศ. ทุกที่

export const parseDate = (iso: string) => parseISO(iso);

/** วันที่แบบเต็ม เช่น "12 Dec 2026" */
export const formatDate = (iso: string | null | undefined) => (iso ? format(parseISO(iso), 'd MMM yyyy') : '—');

/** วันที่แบบสั้น เช่น "12 Dec" */
export const formatShortDate = (iso: string | null | undefined) => (iso ? format(parseISO(iso), 'd MMM') : '—');

/** ช่วงวันที่ เช่น "1 Sep – 18 Sep" */
export const formatRange = (start: string, end: string) => `${formatShortDate(start)} – ${formatShortDate(end)}`;

/** เวลาจาก ISO instant เช่น "06:00 AM" */
export const formatTime = (instant: string) => format(new Date(instant), 'hh:mm a');

/** ช่วงเวลา เช่น "06:00 AM - 07:00 AM" */
export const formatTimeRange = (start: string, end: string) => `${formatTime(start)} - ${formatTime(end)}`;

/** วันที่ตามเวลาเครื่อง ของเวลาที่ให้มา เช่น "2026-12-12" */
export const localDate = (instant: string | Date) => format(new Date(instant), 'yyyy-MM-dd');

export const todayISO = () => format(new Date(), 'yyyy-MM-dd');

export const currentMonth = () => format(new Date(), 'yyyy-MM');

/** ชื่อเดือน เช่น "2026-09" → "September 2026" */
export const formatMonth = (month: string) => format(parseISO(`${month}-01`), 'MMMM yyyy');

/** เลื่อนเดือนไปข้างหน้า/ถอยหลังตามจำนวน by */
export const shiftMonth = (month: string, by: number) => format(addMonths(parseISO(`${month}-01`), by), 'yyyy-MM');

export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(a), parseISO(b));

/** เวลาที่ผ่านมาแล้ว เช่น "just now", "5 minutes ago" */
export const timeAgo = (instant: string) => {
  const ms = Date.now() - new Date(instant).getTime();
  if (ms < 60_000) return 'just now';
  return `${formatDistanceToNowStrict(new Date(instant))} ago`;
};

/** รวมวันที่ ("2026-12-12") กับเวลา ("09:00") จากช่องกรอก เป็น ISO instant */
export const toInstant = (date: string, time: string) => new Date(`${date}T${time}`).toISOString();

/** เวลา "09:00" จาก ISO instant สำหรับใส่ใน <input type="time"> */
export const toTimeInput = (instant: string) => format(new Date(instant), 'HH:mm');
