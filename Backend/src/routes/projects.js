// เส้นทาง /api/projects: สร้าง/ดู/แก้/ลบโปรเจกต์ และข้อมูลหน้า Dashboard
// และต่อเส้นทางย่อยของแต่ละโปรเจกต์ (สมาชิก, คำเชิญ, milestone, task, ประชุม, ปฏิทิน)
import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { badRequest } from '../lib/httpError.js';
import { todayISO } from '../lib/dates.js';
import { findProfileById, findProfilesByIds } from '../lib/profiles.js';
import { id, isoDate, optionalText, parse } from '../lib/validate.js';
import { loadProject, requirePm } from '../middleware/projectAccess.js';
import { buildSummaries, listMemberRows, listMemberships, toProjectSummary } from '../services/projects.js';
import { inviteToProject } from '../services/invitations.js';
import { hydrateTasks } from '../services/tasks.js';
import { countProjects, isOpen } from '../services/stats.js';
import { MILESTONE_COLUMNS, TASK_COLUMNS, toMember, toMembers, toMilestone } from '../services/serialize.js';
import memberRoutes from './members.js';
import projectInvitationRoutes from './projectInvitations.js';
import milestoneRoutes from './milestones.js';
import taskRoutes from './tasks.js';
import meetingRoutes from './meetings.js';
import availabilityRoutes from './availability.js';

const router = Router();

// schema ตรวจข้อมูลตอนสร้างและแก้ไขโปรเจกต์
const name = z.string().trim().min(1, 'Please enter a project name.').max(120, 'Name can be at most 120 characters.');
const shortName = z
  .string()
  .trim()
  .max(16, 'Short name can be at most 16 characters.')
  .transform((v) => v || undefined)
  .optional();
const datesInOrder = (v) => !v.startDate || !v.endDate || v.endDate >= v.startDate;
const datesMessage = { error: 'End date must be on or after the start date.', path: ['endDate'] };

const createSchema = z
  .object({
    name,
    shortName,
    client: optionalText(120, 'Client'),
    startDate: isoDate,
    endDate: isoDate,
    inviteUserIds: z.array(id).max(50).default([]),
    inviteEmails: z.array(z.email({ error: 'One of the emails is not valid.' })).max(50).default([]),
  })
  .refine(datesInOrder, datesMessage);

const updateSchema = z
  .object({
    name: name.optional(),
    shortName,
    client: optionalText(120, 'Client'),
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
    completed: z.boolean().optional(),
  })
  .refine(datesInOrder, datesMessage);

// ชื่อย่อเริ่มต้น = คำแรกของชื่อโปรเจกต์
const defaultShortName = (projectName) => projectName.split(/\s+/)[0].slice(0, 16);

// ข้อมูลสรุปของโปรเจกต์เดียว
async function summaryOf(project, role) {
  const [summary] = await buildSummaries([{ project_id: project.id, role }]);
  return summary;
}

// GET /api/projects
// โปรเจกต์ทั้งหมดของเราพร้อมสถิติ และตัวเลขสำหรับการ์ดหน้า Home
router.get('/', async (req, res) => {
  const items = await buildSummaries(await listMemberships(req.user.id));
  items.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
  res.json({ items, counts: countProjects(items) });
});

// POST /api/projects
// สร้างโปรเจกต์ใหม่: คนสร้างเป็น PM และส่งคำเชิญให้คนที่เลือกไว้
router.post('/', async (req, res) => {
  const body = parse(createSchema, req.body);
  const project = must(
    await supabaseAdmin
      .from('projects')
      .insert({
        name: body.name,
        short_name: body.shortName ?? defaultShortName(body.name),
        client: body.client ?? null,
        start_date: body.startDate,
        end_date: body.endDate,
        created_by: req.user.id,
      })
      .select('*')
      .single(),
  );

  // ใส่คนสร้างเป็น PM ถ้าไม่สำเร็จให้ลบโปรเจกต์ทิ้ง จะได้ไม่มีโปรเจกต์ที่ไม่มีใครเข้าถึงได้
  const { error } = await supabaseAdmin
    .from('project_members')
    .insert({ project_id: project.id, user_id: req.user.id, role: 'pm' });
  if (error) {
    await supabaseAdmin.from('projects').delete().eq('id', project.id);
    throw error;
  }

  const inviter = await findProfileById(req.user.id);
  const invitations = await inviteToProject({
    project,
    inviter,
    userIds: body.inviteUserIds,
    emails: body.inviteEmails,
  });
  res.status(201).json({ project: await summaryOf(project, 'pm'), invitations });
});

// เส้นทางด้านล่างทำงานกับโปรเจกต์เดียว (loadProject เช็กก่อนว่าเราเป็นสมาชิก)
const one = Router({ mergeParams: true });
router.use('/:projectId', loadProject, one);

// GET /api/projects/:projectId — ข้อมูลสรุปของโปรเจกต์
one.get('/', async (req, res) => {
  res.json(await summaryOf(req.project, req.role));
});

// PATCH /api/projects/:projectId — แก้ไขโปรเจกต์ หรือทำเครื่องหมายว่าเสร็จแล้ว (PM เท่านั้น)
one.patch('/', requirePm, async (req, res) => {
  const body = parse(updateSchema, req.body);
  const start = body.startDate ?? req.project.start_date;
  const end = body.endDate ?? req.project.end_date;
  if (end < start) throw badRequest('End date must be on or after the start date.', 'endDate');

  const update = {};
  if (body.name !== undefined) update.name = body.name;
  if (body.shortName !== undefined) update.short_name = body.shortName;
  if (body.client !== undefined) update.client = body.client;
  if (body.startDate !== undefined) update.start_date = body.startDate;
  if (body.endDate !== undefined) update.end_date = body.endDate;
  if (body.completed !== undefined) update.completed_at = body.completed ? new Date().toISOString() : null;

  const project = Object.keys(update).length
    ? must(await supabaseAdmin.from('projects').update(update).eq('id', req.project.id).select('*').single())
    : req.project;
  res.json(await summaryOf(project, req.role));
});

// DELETE /api/projects/:projectId — ลบโปรเจกต์และข้อมูลทั้งหมดในโปรเจกต์ (PM เท่านั้น)
one.delete('/', requirePm, async (req, res) => {
  must(await supabaseAdmin.from('projects').delete().eq('id', req.project.id));
  res.status(204).end();
});

// GET /api/projects/:projectId/dashboard
// ข้อมูลทั้งหมดของแท็บ Dashboard: สรุปโปรเจกต์, milestone, ภาระงานของแต่ละคน, ประชุมล่าสุด และงานใกล้ครบกำหนด
one.get('/dashboard', async (req, res) => {
  const pid = req.project.id;
  const today = todayISO();
  const [tasks, milestones, memberRows, latest] = await Promise.all([
    supabaseAdmin.from('tasks').select(TASK_COLUMNS).eq('project_id', pid).then(must),
    supabaseAdmin.from('milestones').select(MILESTONE_COLUMNS).eq('project_id', pid).order('start_date').then(must),
    listMemberRows(pid),
    supabaseAdmin
      .from('meetings')
      .select('id, title, starts_at, ends_at, summary')
      .eq('project_id', pid)
      .lte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(must),
  ]);

  const profiles = await findProfilesByIds([
    ...memberRows.map((m) => m.user_id),
    ...milestones.flatMap((m) => [m.owner_id, m.status_updated_by]),
  ]);
  const members = toMembers(memberRows, profiles);

  // ประชุมล่าสุดที่เริ่มไปแล้ว พร้อมจำนวนผู้เข้าร่วม
  let latestMeeting = null;
  if (latest) {
    const { count, error } = await supabaseAdmin
      .from('meeting_attendees')
      .select('user_id', { count: 'exact', head: true })
      .eq('meeting_id', latest.id);
    if (error) throw error;
    latestMeeting = {
      id: latest.id,
      title: latest.title,
      startsAt: latest.starts_at,
      endsAt: latest.ends_at,
      summary: latest.summary,
      attendeeCount: count ?? 0,
    };
  }

  // จำนวนงานที่ยังไม่เสร็จของสมาชิกแต่ละคน
  const workload = memberRows
    .map((m) => ({
      user: toMember(profiles.get(m.user_id), m.role),
      openTasks: tasks.filter((t) => t.assignee_id === m.user_id && isOpen(t)).length,
    }))
    .filter((w) => w.user)
    .sort((a, b) => b.openTasks - a.openTasks || a.user.displayName.localeCompare(b.user.displayName));

  // งานที่ยังไม่เสร็จที่ใกล้ครบกำหนดที่สุด 6 งาน
  const upcomingRows = tasks
    .filter((t) => isOpen(t) && t.due_date)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 6);

  res.json({
    project: toProjectSummary(req.project, { role: req.role, tasks, milestones, members, today }),
    milestones: milestones.map((m) => toMilestone(m, { tasks, profiles })),
    workload,
    latestMeeting,
    upcomingDeadlines: await hydrateTasks(upcomingRows, { today }),
  });
});

// เส้นทางย่อยของโปรเจกต์
one.use('/members', memberRoutes);
one.use('/invitations', projectInvitationRoutes);
one.use('/milestones', milestoneRoutes);
one.use('/tasks', taskRoutes);
one.use('/meetings', meetingRoutes);
one.use('/', availabilityRoutes); // /availability และ /notes

export default router;
