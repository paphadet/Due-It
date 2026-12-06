import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { badRequest, forbidden, notFound } from '../lib/httpError.js';
import { todayISO } from '../lib/dates.js';
import { displayName, findProfileById, findProfilesByIds } from '../lib/profiles.js';
import { MILESTONE_STATUSES, id, isoDate, onlyKeys, optionalText, parse } from '../lib/validate.js';
import { assertUuid, requirePm } from '../middleware/projectAccess.js';
import { assertMembers, pmIds } from '../services/projects.js';
import { notify } from '../services/notifications.js';
import { hydrateTasks } from '../services/tasks.js';
import { MILESTONE_COLUMNS, TASK_COLUMNS, toMilestone } from '../services/serialize.js';

// เส้นทาง /api/projects/:projectId/milestones: จัดการ milestone ของโปรเจกต์
const router = Router({ mergeParams: true });

// ชื่อสถานะที่ใช้ในข้อความแจ้งเตือน
const STATUS_LABELS = {
  not_started: 'Not started',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Done',
  blocked: 'Blocked',
};

// schema ตรวจข้อมูล milestone (วันจบต้องไม่ก่อนวันเริ่ม)
const status = z.enum(MILESTONE_STATUSES, { error: 'Unknown status.' });
const fields = {
  name: z.string().trim().min(1, 'Please enter a milestone name.').max(120, 'Name can be at most 120 characters.'),
  startDate: isoDate,
  endDate: isoDate,
  ownerId: id.nullable().optional(),
  status: status.optional(),
  statusNote: optionalText(200, 'Note'),
};
const datesInOrder = (v) => !v.startDate || !v.endDate || v.endDate >= v.startDate;
const datesMessage = { error: 'End date must be on or after the start date.', path: ['endDate'] };
const createSchema = z.object(fields).refine(datesInOrder, datesMessage);
const updateSchema = z.object(fields).partial().refine(datesInOrder, datesMessage);

// แปลงแถว milestone เป็นรูปแบบ API พร้อมความคืบหน้าจาก task
async function serialize(rows, projectId) {
  const ids = rows.map((r) => r.id);
  const [tasks, profiles] = await Promise.all([
    ids.length
      ? supabaseAdmin
          .from('tasks')
          .select('id, milestone_id, status')
          .eq('project_id', projectId)
          .in('milestone_id', ids)
          .then(must)
      : [],
    findProfilesByIds(rows.flatMap((r) => [r.owner_id, r.status_updated_by])),
  ]);
  return rows.map((r) => toMilestone(r, { tasks, profiles }));
}

// GET / — รายการ milestone (ใส่ ?include=tasks เพื่อแนบ task ของแต่ละ milestone มาด้วย)
router.get('/', async (req, res) => {
  const pid = req.project.id;
  const rows = must(
    await supabaseAdmin
      .from('milestones')
      .select(MILESTONE_COLUMNS)
      .eq('project_id', pid)
      .order('start_date')
      .order('end_date')
      .order('created_at'),
  );
  if (req.query.include !== 'tasks') return res.json(await serialize(rows, pid));

  const taskRows = must(
    await supabaseAdmin.from('tasks').select(TASK_COLUMNS).eq('project_id', pid).order('due_date', { nullsFirst: false }),
  );
  const profiles = await findProfilesByIds(rows.flatMap((r) => [r.owner_id, r.status_updated_by]));
  const tasks = await hydrateTasks(taskRows, { today: todayISO() });
  res.json(
    rows.map((r) => ({
      ...toMilestone(r, { tasks: taskRows, profiles }),
      tasks: tasks.filter((t) => t.milestone?.id === r.id),
    })),
  );
});

// POST / — สร้าง milestone (PM เท่านั้น)
router.post('/', requirePm, async (req, res) => {
  const body = parse(createSchema, req.body);
  await assertMembers(req.project.id, [body.ownerId], 'The owner must be a member of this project.', 'ownerId');
  const changedStatus = body.status && body.status !== 'not_started';
  const row = must(
    await supabaseAdmin
      .from('milestones')
      .insert({
        project_id: req.project.id,
        name: body.name,
        owner_id: body.ownerId ?? null,
        start_date: body.startDate,
        end_date: body.endDate,
        status: body.status ?? 'not_started',
        status_note: body.statusNote ?? null,
        status_updated_by: changedStatus ? req.user.id : null,
        status_updated_at: changedStatus ? new Date().toISOString() : null,
      })
      .select(MILESTONE_COLUMNS)
      .single(),
  );
  const [created] = await serialize([row], req.project.id);
  res.status(201).json(created);
});

// หา milestone ในโปรเจกต์นี้ ไม่เจอตอบ 404
async function loadMilestone(req) {
  assertUuid(req.params.milestoneId, 'Milestone');
  const row = must(
    await supabaseAdmin
      .from('milestones')
      .select(MILESTONE_COLUMNS)
      .eq('project_id', req.project.id)
      .eq('id', req.params.milestoneId)
      .maybeSingle(),
  );
  if (!row) throw notFound('Milestone not found.');
  return row;
}

// PATCH /:milestoneId — PM แก้ได้ทุกอย่าง ส่วนเจ้าของ milestone แก้ได้แค่สถานะและโน้ต
router.patch('/:milestoneId', async (req, res) => {
  const current = await loadMilestone(req);
  const isOwner = current.owner_id === req.user.id;
  if (!req.isPm) {
    if (!isOwner) throw forbidden('You can only change the status of milestones you own.');
    onlyKeys(req.body, ['status', 'statusNote'], 'You can only change the status of milestones you own.');
  }
  const body = parse(updateSchema, req.body);

  const start = body.startDate ?? current.start_date;
  const end = body.endDate ?? current.end_date;
  if (end < start) throw badRequest('End date must be on or after the start date.', 'endDate');
  if (body.ownerId) {
    await assertMembers(req.project.id, [body.ownerId], 'The owner must be a member of this project.', 'ownerId');
  }

  const update = {};
  if (body.name !== undefined) update.name = body.name;
  if (body.startDate !== undefined) update.start_date = body.startDate;
  if (body.endDate !== undefined) update.end_date = body.endDate;
  if (body.ownerId !== undefined) update.owner_id = body.ownerId;
  const statusChanged = body.status !== undefined && body.status !== current.status;
  const noteChanged = body.statusNote !== undefined && body.statusNote !== current.status_note;
  if (body.status !== undefined) update.status = body.status;
  if (body.statusNote !== undefined) update.status_note = body.statusNote;
  // จำว่าใครเปลี่ยนสถานะ/โน้ตล่าสุด และเมื่อไหร่
  if (statusChanged || noteChanged) {
    update.status_updated_by = req.user.id;
    update.status_updated_at = new Date().toISOString();
  }

  const row = Object.keys(update).length
    ? must(
        await supabaseAdmin.from('milestones').update(update).eq('id', current.id).select(MILESTONE_COLUMNS).single(),
      )
    : current;

  // ถ้าคนที่ไม่ใช่ PM เปลี่ยนสถานะ ให้แจ้ง PM
  if (statusChanged && !req.isPm) {
    const me = await findProfileById(req.user.id);
    const note = row.status_note ? `: ${row.status_note}` : '';
    await notify(await pmIds(req.project.id), {
      actorId: req.user.id,
      type: 'milestone_status_changed',
      projectId: req.project.id,
      message: `${displayName(me)} set "${row.name}" to ${STATUS_LABELS[row.status]}${note}`,
    });
  }

  const [updated] = await serialize([row], req.project.id);
  res.json(updated);
});

// DELETE /:milestoneId — ลบ milestone (PM เท่านั้น) task ข้างในยังอยู่ แค่ไม่มี milestone
router.delete('/:milestoneId', requirePm, async (req, res) => {
  const row = await loadMilestone(req);
  must(await supabaseAdmin.from('milestones').delete().eq('id', row.id));
  res.status(204).end();
});

export default router;
