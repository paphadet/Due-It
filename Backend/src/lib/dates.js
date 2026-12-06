import { config } from '../config.js';

// ฟังก์ชันช่วยจัดการวันที่
// วันที่ที่ไม่มีเวลาเก็บเป็นสตริง ISO ("2026-12-31") จึงเทียบกันแบบสตริงได้เลย
// การคิดว่า "วันนี้" คือวันไหนจะใช้โซนเวลาของแอป (config.timeZone) เสมอ

// กำหนดค่าคงที่สำหรับจำนวนมิลลิวินาทีในหนึ่งวันและชื่อเดือน
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// วันที่ (YYYY-MM-DD) ของเวลาที่ให้มา ตามโซนเวลาของแอป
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

// จำนวนวันจาก b ถึง a (a − b)
export function diffDays(a, b) {
  return Math.round((toUTC(a) - toUTC(b)) / DAY_MS);
}

// จำนวนวันของช่วงเวลา นับทั้งวันแรกและวันสุดท้าย (1–18 ก.ย. = 18 วัน)
export const durationDays = (start, end) => diffDays(end, start) + 1;

// วันแรกและวันสุดท้ายของเดือน เช่น "2026-09" → { from: "2026-09-01", to: "2026-09-30" }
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

// แปลงวันที่เป็นข้อความ เช่น "2026-12-12" → "12 Dec 2026"
export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// แปลงเวลาเป็นข้อความตามโซนเวลาของแอป เช่น "12 Dec 2026, 06:00 AM"
export function formatDateTime(instant) {
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: config.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(instant));
  return `${formatDate(localDate(instant))}, ${time}`;
}
