// middleware เช็กสิทธิ์ในโปรเจกต์ (สมาชิก / PM) และตัวช่วยตรวจ UUID
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { forbidden, notFound } from '../lib/httpError.js';
import { PROJECT_COLUMNS } from '../services/serialize.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ตรวจสอบว่าอยู่ในโปรเจกต์หรือไม่แล้วดึงข้อมูลมา
// คนนอกโปรเจกต์จะได้ 404 จะได้ไม่รู้ว่าโปรเจกต์นี้มีอยู่จริง
// ผลลัพธ์เก็บไว้ที่ req.project, req.role ('pm' | 'member') และ req.isPm
export async function loadProject(req, _res, next) {
  const { projectId } = req.params;
  if (!UUID_RE.test(projectId)) throw notFound('Project not found.');

  const [membership, project] = await Promise.all([
    supabaseAdmin
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', req.user.id)
      .maybeSingle()
      .then(must),
    supabaseAdmin.from('projects').select(PROJECT_COLUMNS).eq('id', projectId).maybeSingle().then(must),
  ]);
  if (!membership || !project) throw notFound('Project not found.');

  req.project = project;
  req.role = membership.role;
  req.isPm = membership.role === 'pm';
  next();
}

// ให้ผ่านเฉพาะ PM ของโปรเจกต์ คนอื่นได้ 403
export function requirePm(req, _res, next) {
  if (!req.isPm) throw forbidden('Only the project manager can do that.');
  next();
}

export const isUuid = (value) => UUID_RE.test(value ?? '');

// ถ้าค่าไม่ใช่ UUID ให้ตอบ 404 ไปเลย (กัน error จาก Postgres ตอนแปลงชนิดข้อมูล)
export function assertUuid(value, what = 'Item') {
  if (!isUuid(value)) throw notFound(`${what} not found.`);
}
