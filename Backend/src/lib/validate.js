// ตัวช่วยตรวจข้อมูลที่ส่งเข้ามาด้วย zod และ schema ที่ใช้ซ้ำหลายที่
import { z } from 'zod';
import { badRequest, forbidden } from './httpError.js';

// ตรวจข้อมูลด้วย schema ของ zod ถ้าไม่ผ่านจะตอบ 400 พร้อมปัญหาแรกที่เจอ
export function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    throw badRequest(issue.message, issue.path.length ? issue.path.join('.') : undefined);
  }
  return result.data;
}

// รูปแบบข้อมูลพื้นฐานที่ใช้บ่อย
export const id = z.guid({ error: 'Invalid id.' });
export const isoDate = z.iso.date({ error: 'Use a date like 2026-12-31.' });
export const isoDateTime = z.iso.datetime({ offset: true, error: 'Use a date and time like 2026-12-31T09:00:00Z.' });
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a month like 2026-12.');

// ข้อความที่ไม่บังคับกรอก: ตัดช่องว่างหัวท้าย และ "" จะกลายเป็น null
export const optionalText = (max, label = 'This field') =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .transform((v) => v || null)
    .nullable()
    .optional();

// ลิงก์ที่ไม่บังคับกรอก ต้องขึ้นต้นด้วย http:// หรือ https://
export const optionalLink = z
  .string()
  .trim()
  .max(500, 'Link can be at most 500 characters.')
  .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), 'Links must start with http:// or https://')
  .transform((v) => v || null)
  .nullable()
  .optional();

// ค่าที่ยอมรับ (ต้องตรงกับ check ใน supabase/schema.sql)
export const TASK_STATUSES = ['todo', 'in_progress', 'review', 'done', 'cancelled'];
export const TASK_PRIORITIES = ['low', 'medium', 'high'];
export const MILESTONE_STATUSES = ['not_started', 'in_progress', 'in_review', 'done', 'blocked'];

// ตอบ 403 ถ้า body มีฟิลด์อื่นนอกจาก allowed (ใช้จำกัดว่าคนที่ไม่ใช่ PM แก้ได้แค่บางฟิลด์)
export function onlyKeys(body, allowed, message) {
  const extra = Object.keys(body ?? {}).filter((k) => !allowed.includes(k));
  if (extra.length) throw forbidden(message);
}
