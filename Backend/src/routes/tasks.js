import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { badRequest, forbidden, notFound } from '../lib/httpError.js';
import { addDays, todayISO } from '../lib/dates.js';
import { displayName, findProfileById } from '../lib/profiles.js';
import { TASK_PRIORITIES, TASK_STATUSES, id, isoDate, onlyKeys, optionalText, parse } from '../lib/validate.js';
import { assertUuid, requirePm } from '../middleware/projectAccess.js';
import { assertMembers, listMemberships, pmIds } from '../services/projects.js';
import { notify } from '../services/notifications.js';
import { STATUS_LABELS, getTaskRow, hydrateTasks, nextPosition } from '../services/tasks.js';
import { TASK_COLUMNS } from '../services/serialize.js';
import { OPEN_STATUSES } from '../services/stats.js';

// เส้นทาง /api/projects/:projectId/tasks: จัดการ task ของโปรเจกต์ (บอร์ด Kanban)
const router = Router({ mergeParams: true });

// schema ตรวจข้อมูลตอนสร้างและแก้ไข task
const fields = {
  title: z.string().trim().min(1, 'Please enter a task name.').max(200, 'Task name can be at most 200 characters.'),
  description: optionalText(2000, 'Description'),
  assigneeId: id.nullable().optional(),
  dueDate: isoDate.nullable().optional(),
  priority: z.enum(TASK_PRIORITIES, { error: 'Priority must be low, medium or high.' }).optional(),
  milestoneId: id.nullable().optional(),
  status: z.enum(TASK_STATUSES, { error: 'Unknown status.' }).optional(),
  position: z.number().finite().optional(),
};
const createSchema = z.object(fields);
const updateSchema = z.object(fields).partial();

// เช็กว่า milestone ที่เลือกอยู่ในโปรเจกต์นี้จริง
async function assertMilestone(projectId, milestoneId) {
  if (!milestoneId) return;
  const row = must(
    await supabaseAdmin.from('milestones').select('id').eq('project_id', projectId).eq('id', milestoneId).maybeSingle(),
  );
  if (!row) throw badRequest('That milestone is not part of this project.', 'milestoneId');
}

// แจ้งเตือนคนที่ได้รับมอบหมายงาน (ยกเว้นมอบให้ตัวเอง)
async function notifyAssigned(task, project, actorId) {
  if (!task.assignee_id || task.assignee_id === actorId) return;
  const me = await findProfileById(actorId);
  await notify([task.assignee_id], {
    actorId,
    type: 'task_assigned',
    projectId: project.id,
    taskId: task.id,
    message: `${displayName(me)} assigned you "${task.title}" in ${project.name}`,
  });
}

// GET / — รายการ task (กรองด้วย ?assigneeId= &status= &milestoneId= ได้)
router.get('/', async (req, res) => {
  let query = supabaseAdmin.from('tasks').select(TASK_COLUMNS).eq('project_id', req.project.id);
  const { assigneeId, status, milestoneId } = req.query;
  if (typeof assigneeId === 'string' && assigneeId) query = query.eq('assignee_id', assigneeId);
  if (typeof status === 'string' && TASK_STATUSES.includes(status)) query = query.eq('status', status);
  if (typeof milestoneId === 'string' && milestoneId) query = query.eq('milestone_id', milestoneId);
  const rows = must(await query.order('position').order('created_at'));
  res.json(await hydrateTasks(rows));
});

// POST / — สร้าง task (PM เท่านั้นที่มอบหมายงานได้)
router.post('/', requirePm, async (req, res) => {
  const body = parse(createSchema, req.body);
  await assertMembers(req.project.id, [body.assigneeId], 'The assignee must be a member of this project.', 'assigneeId');
  await assertMilestone(req.project.id, body.milestoneId);
  const status = body.status ?? 'todo';
  const row = must(
    await supabaseAdmin
      .from('tasks')
      .insert({
        project_id: req.project.id,
        title: body.title,
        description: body.description ?? null,
        assignee_id: body.assigneeId ?? null,
        due_date: body.dueDate ?? null,
        priority: body.priority ?? 'medium',
        milestone_id: body.milestoneId ?? null,
        status,
        position: body.position ?? (await nextPosition(req.project.id, status)),
        completed_at: status === 'done' ? new Date().toISOString() : null,
        created_by: req.user.id,
      })
      .select(TASK_COLUMNS)
      .single(),
  );
  await notifyAssigned(row, req.project, req.user.id);
  const [task] = await hydrateTasks([row]);
  res.status(201).json(task);
});

// หา task ในโปรเจกต์นี้ ไม่เจอตอบ 404
async function loadTask(req) {
  assertUuid(req.params.taskId, 'Task');
  const row = await getTaskRow(req.project.id, req.params.taskId);
  if (!row) throw notFound('Task not found.');
  return row;
}

// PATCH /:taskId — PM แก้ได้ทุกอย่าง ส่วนคนที่ได้รับมอบหมายย้ายการ์ดได้อย่างเดียว (สถานะ/ตำแหน่ง)
router.patch('/:taskId', async (req, res) => {
  const current = await loadTask(req);
  if (!req.isPm) {
    if (current.assignee_id !== req.user.id) throw forbidden('You can only update tasks assigned to you.');
    onlyKeys(req.body, ['status', 'position'], 'Only the project manager can edit task details.');
  }
  const body = parse(updateSchema, req.body);
  if (body.assigneeId) {
    await assertMembers(req.project.id, [body.assigneeId], 'The assignee must be a member of this project.', 'assigneeId');
  }
  if (body.milestoneId) await assertMilestone(req.project.id, body.milestoneId);

  const update = {};
  for (const [key, column] of [
    ['title', 'title'],
    ['description', 'description'],
    ['assigneeId', 'assignee_id'],
    ['dueDate', 'due_date'],
    ['priority', 'priority'],
    ['milestoneId', 'milestone_id'],
    ['position', 'position'],
  ]) {
    if (body[key] !== undefined) update[column] = body[key];
  }
  const statusChanged = body.status !== undefined && body.status !== current.status;
  // เปลี่ยนสถานะ: บันทึกเวลาที่เสร็จ และย้ายการ์ดไปท้ายคอลัมน์ใหม่ (ถ้าไม่ได้ระบุตำแหน่ง)
  if (statusChanged) {
    update.status = body.status;
    update.completed_at = body.status === 'done' ? new Date().toISOString() : null;
    if (body.position === undefined) update.position = await nextPosition(req.project.id, body.status);
  }

  const row = Object.keys(update).length
    ? must(await supabaseAdmin.from('tasks').update(update).eq('id', current.id).select(TASK_COLUMNS).single())
    : current;

  // เปลี่ยนคนรับผิดชอบ ให้แจ้งเตือนคนใหม่
  if (body.assigneeId !== undefined && row.assignee_id !== current.assignee_id) {
    await notifyAssigned(row, req.project, req.user.id);
  }
  // ถ้าคนที่ไม่ใช่ PM เปลี่ยนสถานะ ให้แจ้ง PM
  if (statusChanged && !req.isPm) {
    const me = await findProfileById(req.user.id);
    await notify(await pmIds(req.project.id), {
      actorId: req.user.id,
      type: 'task_status_changed',
      projectId: req.project.id,
      taskId: row.id,
      message: `${displayName(me)} moved "${row.title}" to ${STATUS_LABELS[row.status]}`,
    });
  }

  const [task] = await hydrateTasks([row]);
  res.json(task);
});

// DELETE /:taskId — ลบ task (PM เท่านั้น)
router.delete('/:taskId', requirePm, async (req, res) => {
  const row = await loadTask(req);
  must(await supabaseAdmin.from('tasks').delete().eq('id', row.id));
  res.status(204).end();
});

export default router;

// เส้นทาง /api/tasks (งานจากทุกโปรเจกต์ของเรา)
export const followUpRouter = Router();

// GET /api/tasks/follow-up?days=7 — งานที่เลยกำหนดหรือใกล้ครบกำหนด (เฉพาะโปรเจกต์ที่ยังไม่เสร็จ)
// PM เห็นทุกงานในโปรเจกต์ที่ดูแล ส่วนสมาชิกเห็นแค่งานของตัวเอง
followUpRouter.get('/follow-up', async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 60);
  const memberships = await listMemberships(req.user.id);
  if (!memberships.length) return res.json([]);

  const active = must(
    await supabaseAdmin
      .from('projects')
      .select('id')
      .in(
        'id',
        memberships.map((m) => m.project_id),
      )
      .is('completed_at', null),
  );
  const activeIds = new Set(active.map((p) => p.id));
  const managed = memberships.filter((m) => m.role === 'pm' && activeIds.has(m.project_id)).map((m) => m.project_id);
  const joined = memberships.filter((m) => m.role !== 'pm' && activeIds.has(m.project_id)).map((m) => m.project_id);

  const today = todayISO();
  const until = addDays(today, days);
  const base = () =>
    supabaseAdmin.from('tasks').select(TASK_COLUMNS).in('status', OPEN_STATUSES).not('due_date', 'is', null).lte('due_date', until);

  const [a, b] = await Promise.all([
    managed.length ? base().in('project_id', managed).then(must) : [],
    joined.length ? base().in('project_id', joined).eq('assignee_id', req.user.id).then(must) : [],
  ]);
  const rows = [...a, ...b].sort((x, y) => x.due_date.localeCompare(y.due_date)).slice(0, 30);
  res.json(await hydrateTasks(rows, { withProject: true, today }));
});
