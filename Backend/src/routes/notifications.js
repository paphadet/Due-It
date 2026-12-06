import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { notFound } from '../lib/httpError.js';
import { findProfilesByIds, toUserLite } from '../lib/profiles.js';
import { isoDateTime, parse } from '../lib/validate.js';
import { assertUuid } from '../middleware/projectAccess.js';
import { generateReminders } from '../services/notifications.js';
import { INVITATION_COLUMNS, invitationState } from '../services/invitations.js';
import { projectRef } from '../services/serialize.js';

// เส้นทาง /api/notifications: แจ้งเตือนของผู้ใช้
const router = Router();

const listSchema = z.object({
  unreadOnly: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: isoDateTime.optional(),
});

// GET / — รายการแจ้งเตือน ล่าสุดขึ้นก่อน
// ?unreadOnly=true &limit=30 &before=<createdAt ของรายการสุดท้าย> (ใช้โหลดหน้าถัดไป)
router.get('/', async (req, res) => {
  const q = parse(listSchema, req.query);
  // สร้างแจ้งเตือนงานใกล้ครบกำหนด/เลยกำหนดก่อน แล้วค่อยดึงรายการ
  await generateReminders(req.user.id);

  let query = supabaseAdmin
    .from('notifications')
    .select('id, actor_id, type, project_id, task_id, meeting_id, invitation_id, message, read_at, created_at')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .limit(q.limit + 1); // ดึงเกินมา 1 รายการ เพื่อดูว่ายังมีหน้าถัดไปไหม
  if (q.unreadOnly === 'true') query = query.is('read_at', null);
  if (q.before) query = query.lt('created_at', q.before);
  const rows = must(await query);
  const page = rows.slice(0, q.limit);

  const projectIds = unique(page.map((n) => n.project_id));
  const invitationIds = unique(page.map((n) => n.invitation_id));
  const [profiles, projects, invitations] = await Promise.all([
    findProfilesByIds(page.map((n) => n.actor_id)),
    projectIds.length
      ? supabaseAdmin.from('projects').select('id, name, short_name').in('id', projectIds).then(must)
      : [],
    invitationIds.length
      ? supabaseAdmin.from('project_invitations').select(INVITATION_COLUMNS).in('id', invitationIds).then(must)
      : [],
  ]);
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const invitationMap = new Map(invitations.map((i) => [i.id, i]));

  res.json({
    items: page.map((n) => {
      const inv = n.invitation_id ? invitationMap.get(n.invitation_id) : null;
      return {
        id: n.id,
        type: n.type,
        message: n.message,
        actor: toUserLite(profiles.get(n.actor_id)),
        project: projectRef(projectMap.get(n.project_id)),
        taskId: n.task_id,
        meetingId: n.meeting_id,
        invitation: inv ? { id: inv.id, state: invitationState(inv) } : null,
        readAt: n.read_at,
        createdAt: n.created_at,
      };
    }),
    nextCursor: rows.length > q.limit ? page[page.length - 1].created_at : null,
  });
});

// GET /unread-count — จำนวนที่ยังไม่อ่าน สำหรับตัวเลขบนแถบด้านข้าง
router.get('/unread-count', async (req, res) => {
  await generateReminders(req.user.id);
  const { count, error } = await supabaseAdmin
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', req.user.id)
    .is('read_at', null);
  if (error) throw error;
  res.json({ count: count ?? 0 });
});

// POST /read-all — ทำเครื่องหมายว่าอ่านทั้งหมดแล้ว
router.post('/read-all', async (req, res) => {
  must(
    await supabaseAdmin
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', req.user.id)
      .is('read_at', null),
  );
  res.status(204).end();
});

// POST /:id/read — ทำเครื่องหมายว่าอ่านแจ้งเตือนนี้แล้ว
router.post('/:id/read', async (req, res) => {
  assertUuid(req.params.id, 'Notification');
  const rows = must(
    await supabaseAdmin
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', req.user.id)
      .eq('id', req.params.id)
      .is('read_at', null)
      .select('id'),
  );
  // ไม่มีแถวถูกอัปเดต: อาจอ่านไปแล้ว หรือไม่มีแจ้งเตือนนี้จริงๆ
  if (!rows.length) {
    const exists = must(
      await supabaseAdmin.from('notifications').select('id').eq('user_id', req.user.id).eq('id', req.params.id).maybeSingle(),
    );
    if (!exists) throw notFound('Notification not found.');
  }
  res.status(204).end();
});

export default router;
