// การประชุม: ภาพรวมจากทุกโปรเจกต์ (/api/meetings) และการจัดการในแต่ละโปรเจกต์ (/api/projects/:projectId/meetings)
import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/httpError.js';
import { formatDateTime } from '../lib/dates.js';
import { displayName, findProfileById, findProfilesByIds, toUserLite } from '../lib/profiles.js';
import { TASK_PRIORITIES, id, isoDate, isoDateTime, optionalLink, optionalText, parse } from '../lib/validate.js';
import { assertUuid, requirePm } from '../middleware/projectAccess.js';
import { assertMembers, listMemberships } from '../services/projects.js';
import { notify } from '../services/notifications.js';
import { hydrateTasks, nextPosition } from '../services/tasks.js';
import { MEETING_COLUMNS, TASK_COLUMNS, projectRef, toActionItem } from '../services/serialize.js';

// ---------------------------------------------------------------------
// แปลงข้อมูลเป็นรูปแบบที่ส่งกลับใน API
// ---------------------------------------------------------------------

// แปลงแถวประชุมเป็นรายการ พร้อมผู้เข้าร่วมและจำนวน action item
// canEdit ขึ้นกับบทบาทของเราในแต่ละโปรเจกต์
async function toMeetingItems(rows, { userId, pmProjectIds }) {
  if (!rows.length) return [];
  const ids = rows.map((m) => m.id);
  const [attendeeRows, actionRows, projects] = await Promise.all([
    supabaseAdmin.from('meeting_attendees').select('meeting_id, user_id').in('meeting_id', ids).then(must),
    supabaseAdmin.from('meeting_action_items').select('meeting_id').in('meeting_id', ids).then(must),
    supabaseAdmin
      .from('projects')
      .select('id, name, short_name')
      .in('id', unique(rows.map((m) => m.project_id)))
      .then(must),
  ]);
  const profiles = await findProfilesByIds(attendeeRows.map((a) => a.user_id));
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return rows.map((m) => ({
    id: m.id,
    projectId: m.project_id,
    project: projectRef(projectMap.get(m.project_id)),
    title: m.title,
    startsAt: m.starts_at,
    endsAt: m.ends_at,
    location: m.location,
    link: m.link,
    createdBy: m.created_by,
    canEdit: m.created_by === userId || pmProjectIds.has(m.project_id),
    attendees: attendeeRows
      .filter((a) => a.meeting_id === m.id)
      .map((a) => toUserLite(profiles.get(a.user_id)))
      .filter(Boolean)
      .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    actionItemCount: actionRows.filter((a) => a.meeting_id === m.id).length,
  }));
}

// รายละเอียดประชุมหนึ่งรายการ: สรุป ข้อตัดสินใจ และ action item
async function toMeetingDetail(row, req) {
  const [item] = await toMeetingItems([row], {
    userId: req.user.id,
    pmProjectIds: new Set(req.isPm ? [req.project.id] : []),
  });
  const actionRows = must(
    await supabaseAdmin
      .from('meeting_action_items')
      .select('id, description, owner_id, due_date, task_id, created_at')
      .eq('meeting_id', row.id)
      .order('created_at'),
  );
  const profiles = await findProfilesByIds(actionRows.map((a) => a.owner_id));
  return {
    ...item,
    summary: row.summary,
    decisions: row.decisions ?? [],
    actionItems: actionRows.map((a) => toActionItem(a, profiles)),
  };
}

// แจ้งเตือนคนที่ถูกเชิญเข้าประชุม (เฉพาะประชุมที่ยังไม่เริ่ม)
async function notifyInvited(meeting, project, actorId, userIds) {
  if (!userIds.length || new Date(meeting.starts_at) < new Date()) return;
  const me = await findProfileById(actorId);
  await notify(userIds, {
    actorId,
    type: 'meeting_invited',
    projectId: project.id,
    meetingId: meeting.id,
    message: `${displayName(me)} invited you to "${meeting.title}" on ${formatDateTime(meeting.starts_at)}`,
  });
}

// ---------------------------------------------------------------------
// /api/meetings — ประชุมจากทุกโปรเจกต์ของเรา (หน้า Meeting)
// ---------------------------------------------------------------------
export const meetingsOverviewRouter = Router();

// GET /api/meetings — ประชุมที่จะถึง (?scope=past ดูที่ผ่านไปแล้ว, ?projectId= กรองตามโปรเจกต์)
meetingsOverviewRouter.get('/', async (req, res) => {
  const memberships = await listMemberships(req.user.id);
  if (!memberships.length) return res.json([]);
  const now = new Date().toISOString();
  let query = supabaseAdmin
    .from('meetings')
    .select(MEETING_COLUMNS)
    .in(
      'project_id',
      memberships.map((m) => m.project_id),
    );
  if (typeof req.query.projectId === 'string' && req.query.projectId) {
    query = query.eq('project_id', req.query.projectId);
  }
  query =
    req.query.scope === 'past'
      ? query.lt('ends_at', now).order('starts_at', { ascending: false }).limit(50)
      : query.gte('ends_at', now).order('starts_at').limit(100);

  const rows = must(await query);
  const pmProjectIds = new Set(memberships.filter((m) => m.role === 'pm').map((m) => m.project_id));
  res.json(await toMeetingItems(rows, { userId: req.user.id, pmProjectIds }));
});

// ---------------------------------------------------------------------
// /api/projects/:projectId/meetings — ประชุมของโปรเจกต์เดียว
// ---------------------------------------------------------------------
const router = Router({ mergeParams: true });

// schema ตรวจข้อมูลประชุม (เวลาจบต้องหลังเวลาเริ่ม)
const meetingFields = {
  title: z.string().trim().min(1, 'Please enter the agenda.').max(200, 'Agenda can be at most 200 characters.'),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
  location: optionalText(200, 'Location'),
  link: optionalLink,
  attendeeIds: z.array(id).max(100),
  summary: optionalText(5000, 'Summary'),
  decisions: z.array(z.string().trim().min(1).max(300, 'Each decision can be at most 300 characters.')).max(30),
};
const timesInOrder = (v) => !v.startsAt || !v.endsAt || new Date(v.endsAt) > new Date(v.startsAt);
const timesMessage = { error: 'End time must be after the start time.', path: ['endsAt'] };
const createSchema = z
  .object({ ...meetingFields, attendeeIds: meetingFields.attendeeIds.default([]), decisions: meetingFields.decisions.default([]) })
  .refine(timesInOrder, timesMessage);
const updateSchema = z.object(meetingFields).partial().refine(timesInOrder, timesMessage);

// schema ของ action item
const actionFields = {
  description: z.string().trim().min(1, 'Please describe the action item.').max(300, 'Action items can be at most 300 characters.'),
  ownerId: id.nullable().optional(),
  dueDate: isoDate.nullable().optional(),
};

// GET / — ประชุมทั้งหมดของโปรเจกต์ (ล่าสุดขึ้นก่อน)
router.get('/', async (req, res) => {
  const rows = must(
    await supabaseAdmin
      .from('meetings')
      .select(MEETING_COLUMNS)
      .eq('project_id', req.project.id)
      .order('starts_at', { ascending: false }),
  );
  res.json(
    await toMeetingItems(rows, { userId: req.user.id, pmProjectIds: new Set(req.isPm ? [req.project.id] : []) }),
  );
});

// POST / — สมาชิกทุกคนนัดประชุมได้ (หรือจะบันทึกการประชุมที่ผ่านไปแล้วก็ได้)
router.post('/', async (req, res) => {
  const body = parse(createSchema, req.body);
  const attendeeIds = unique(body.attendeeIds);
  await assertMembers(req.project.id, attendeeIds, 'Attendees must be members of this project.', 'attendeeIds');

  const row = must(
    await supabaseAdmin
      .from('meetings')
      .insert({
        project_id: req.project.id,
        title: body.title,
        starts_at: body.startsAt,
        ends_at: body.endsAt,
        location: body.location ?? null,
        link: body.link ?? null,
        summary: body.summary ?? null,
        decisions: body.decisions,
        created_by: req.user.id,
      })
      .select(MEETING_COLUMNS)
      .single(),
  );
  if (attendeeIds.length) {
    must(
      await supabaseAdmin
        .from('meeting_attendees')
        .insert(attendeeIds.map((userId) => ({ meeting_id: row.id, user_id: userId }))),
    );
  }
  await notifyInvited(row, req.project, req.user.id, attendeeIds);
  res.status(201).json(await toMeetingDetail(row, req));
});

// หาประชุมในโปรเจกต์นี้ ไม่เจอตอบ 404
async function loadMeeting(req) {
  assertUuid(req.params.meetingId, 'Meeting');
  const row = must(
    await supabaseAdmin
      .from('meetings')
      .select(MEETING_COLUMNS)
      .eq('project_id', req.project.id)
      .eq('id', req.params.meetingId)
      .maybeSingle(),
  );
  if (!row) throw notFound('Meeting not found.');
  return row;
}

// คนสร้างประชุมและ PM เท่านั้นที่แก้ไขประชุมและบันทึกการประชุมได้
function assertCanEdit(req, meeting) {
  if (!req.isPm && meeting.created_by !== req.user.id) {
    throw forbidden('Only the person who created this meeting or the project manager can change it.');
  }
}

// GET /:meetingId — ดูรายละเอียดประชุม
router.get('/:meetingId', async (req, res) => {
  res.json(await toMeetingDetail(await loadMeeting(req), req));
});

// PATCH /:meetingId — แก้ไขประชุม และเพิ่ม/ลบผู้เข้าร่วม (คนที่ถูกเพิ่มใหม่จะได้แจ้งเตือน)
router.patch('/:meetingId', async (req, res) => {
  const current = await loadMeeting(req);
  assertCanEdit(req, current);
  const body = parse(updateSchema, req.body);
  const startsAt = body.startsAt ?? current.starts_at;
  const endsAt = body.endsAt ?? current.ends_at;
  if (new Date(endsAt) <= new Date(startsAt)) throw badRequest('End time must be after the start time.', 'endsAt');

  const update = {};
  for (const [key, column] of [
    ['title', 'title'],
    ['startsAt', 'starts_at'],
    ['endsAt', 'ends_at'],
    ['location', 'location'],
    ['link', 'link'],
    ['summary', 'summary'],
    ['decisions', 'decisions'],
  ]) {
    if (body[key] !== undefined) update[column] = body[key];
  }
  const row = Object.keys(update).length
    ? must(await supabaseAdmin.from('meetings').update(update).eq('id', current.id).select(MEETING_COLUMNS).single())
    : current;

  if (body.attendeeIds) {
    const wanted = unique(body.attendeeIds);
    await assertMembers(req.project.id, wanted, 'Attendees must be members of this project.', 'attendeeIds');
    const existing = must(
      await supabaseAdmin.from('meeting_attendees').select('user_id').eq('meeting_id', row.id),
    ).map((a) => a.user_id);
    const added = wanted.filter((u) => !existing.includes(u));
    const removed = existing.filter((u) => !wanted.includes(u));
    if (removed.length) {
      must(await supabaseAdmin.from('meeting_attendees').delete().eq('meeting_id', row.id).in('user_id', removed));
    }
    if (added.length) {
      must(
        await supabaseAdmin
          .from('meeting_attendees')
          .insert(added.map((userId) => ({ meeting_id: row.id, user_id: userId }))),
      );
      await notifyInvited(row, req.project, req.user.id, added);
    }
  }
  res.json(await toMeetingDetail(row, req));
});

// DELETE /:meetingId — ลบประชุม
router.delete('/:meetingId', async (req, res) => {
  const row = await loadMeeting(req);
  assertCanEdit(req, row);
  must(await supabaseAdmin.from('meetings').delete().eq('id', row.id));
  res.status(204).end();
});

// ---------------------------------------------------------------------
// Action item ของประชุม (คนสร้างประชุมหรือ PM จัดการได้)
// ---------------------------------------------------------------------
// หา action item ในประชุมนี้ ไม่เจอตอบ 404
async function loadActionItem(req, meeting) {
  assertUuid(req.params.itemId, 'Action item');
  const row = must(
    await supabaseAdmin
      .from('meeting_action_items')
      .select('id, meeting_id, description, owner_id, due_date, task_id, created_at')
      .eq('meeting_id', meeting.id)
      .eq('id', req.params.itemId)
      .maybeSingle(),
  );
  if (!row) throw notFound('Action item not found.');
  return row;
}

// POST /:meetingId/action-items — เพิ่ม action item
router.post('/:meetingId/action-items', async (req, res) => {
  const meeting = await loadMeeting(req);
  assertCanEdit(req, meeting);
  const body = parse(z.object(actionFields), req.body);
  await assertMembers(req.project.id, [body.ownerId], 'The owner must be a member of this project.', 'ownerId');
  must(
    await supabaseAdmin.from('meeting_action_items').insert({
      meeting_id: meeting.id,
      description: body.description,
      owner_id: body.ownerId ?? null,
      due_date: body.dueDate ?? null,
    }),
  );
  res.status(201).json(await toMeetingDetail(meeting, req));
});

// PATCH /:meetingId/action-items/:itemId — แก้ไข action item
router.patch('/:meetingId/action-items/:itemId', async (req, res) => {
  const meeting = await loadMeeting(req);
  assertCanEdit(req, meeting);
  const item = await loadActionItem(req, meeting);
  const body = parse(z.object(actionFields).partial(), req.body);
  if (body.ownerId) {
    await assertMembers(req.project.id, [body.ownerId], 'The owner must be a member of this project.', 'ownerId');
  }
  const update = {};
  if (body.description !== undefined) update.description = body.description;
  if (body.ownerId !== undefined) update.owner_id = body.ownerId;
  if (body.dueDate !== undefined) update.due_date = body.dueDate;
  if (Object.keys(update).length) {
    must(await supabaseAdmin.from('meeting_action_items').update(update).eq('id', item.id));
  }
  res.json(await toMeetingDetail(meeting, req));
});

// DELETE /:meetingId/action-items/:itemId — ลบ action item
router.delete('/:meetingId/action-items/:itemId', async (req, res) => {
  const meeting = await loadMeeting(req);
  assertCanEdit(req, meeting);
  const item = await loadActionItem(req, meeting);
  must(await supabaseAdmin.from('meeting_action_items').delete().eq('id', item.id));
  res.json(await toMeetingDetail(meeting, req));
});

// POST /:meetingId/action-items/:itemId/send-to-task
// แปลง action item เป็น task (PM เท่านั้น เพราะ PM เป็นคนมอบหมายงาน)
router.post('/:meetingId/action-items/:itemId/send-to-task', requirePm, async (req, res) => {
  const meeting = await loadMeeting(req);
  const item = await loadActionItem(req, meeting);
  if (item.task_id) throw conflict('This action item is already a task.');
  const body = parse(
    z.object({
      milestoneId: id.nullable().optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
    }),
    req.body,
  );
  if (body.milestoneId) {
    const m = must(
      await supabaseAdmin
        .from('milestones')
        .select('id')
        .eq('project_id', req.project.id)
        .eq('id', body.milestoneId)
        .maybeSingle(),
    );
    if (!m) throw badRequest('That milestone is not part of this project.', 'milestoneId');
  }
  // เจ้าของ action item อาจออกจากโปรเจกต์ไปแล้วหลังประชุม ถ้าออกแล้ว task จะไม่มีผู้รับผิดชอบ
  const ownerStillMember = item.owner_id
    ? Boolean(
        must(
          await supabaseAdmin
            .from('project_members')
            .select('user_id')
            .eq('project_id', req.project.id)
            .eq('user_id', item.owner_id)
            .maybeSingle(),
        ),
      )
    : false;

  const taskRow = must(
    await supabaseAdmin
      .from('tasks')
      .insert({
        project_id: req.project.id,
        title: item.description,
        description: `From the meeting "${meeting.title}"`,
        assignee_id: ownerStillMember ? item.owner_id : null,
        due_date: item.due_date,
        priority: body.priority ?? 'medium',
        milestone_id: body.milestoneId ?? null,
        status: 'todo',
        position: await nextPosition(req.project.id, 'todo'),
        created_by: req.user.id,
      })
      .select(TASK_COLUMNS)
      .single(),
  );
  must(await supabaseAdmin.from('meeting_action_items').update({ task_id: taskRow.id }).eq('id', item.id));

  if (taskRow.assignee_id && taskRow.assignee_id !== req.user.id) {
    const me = await findProfileById(req.user.id);
    await notify([taskRow.assignee_id], {
      actorId: req.user.id,
      type: 'task_assigned',
      projectId: req.project.id,
      taskId: taskRow.id,
      message: `${displayName(me)} assigned you "${taskRow.title}" in ${req.project.name}`,
    });
  }
  const [task] = await hydrateTasks([taskRow]);
  res.status(201).json({ task, meeting: await toMeetingDetail(meeting, req) });
});

export default router;
