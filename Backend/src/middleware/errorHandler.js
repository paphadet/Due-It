// ตัวจัดการ error กลาง: แปลง error ทุกแบบเป็น JSON { error } พร้อม HTTP status ที่เหมาะสม
import { HttpError } from '../lib/httpError.js';

// รหัส error ของ Postgres ที่ Supabase ส่งกลับมา → [status, ข้อความสำหรับผู้ใช้]
const PG_MESSAGES = {
  23505: [409, 'That already exists.'],
  23503: [400, 'A linked item does not exist any more.'],
  23514: [400, 'Some values are out of range.'],
  '22P02': [400, 'Some values have the wrong format.'],
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  // error ที่โค้ดเราตั้งใจ throw (มี status อยู่แล้ว)
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.field && { field: err.field }) });
  }
  // body ที่ส่งมาไม่ใช่ JSON ที่ถูกต้อง
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  const pg = PG_MESSAGES[err?.code];
  if (pg) {
    console.warn(`Database rejected a write (${err.code}): ${err.message}`);
    return res.status(pg[0]).json({ error: pg[1] });
  }
  // error อื่นที่ไม่ได้คาดไว้: log ไว้ แล้วตอบ 500
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
