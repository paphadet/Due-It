import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { must } from '../lib/db.js';
import { addDays, eachDay, localDate, monthBounds, todayISO } from '../lib/dates.js';
import { month, parse } from '../lib/validate.js';
import { listMemberships } from '../services/projects.js';
import { projectRef } from '../services/serialize.js';

// เส้นทาง /api/calendar: ปฏิทินรายเดือนส่วนตัวในหน้า Plan
const router = Router();

// GET /api/calendar?month=2026-12
// task ที่เราต้องส่ง, milestone ของโปรเจกต์ที่เราอยู่, ประชุมที่เราเข้าร่วมหรือสร้างเอง
// และวันที่เราตั้งเป็นวันหยุดในแต่ละโปรเจกต์
router.get('/', async (req, res) => {
  const today = todayISO();
  const m = parse(z.object({ month: month.default(today.slice(0, 7)) }), req.query).month;
  const { from, to } = monthBounds(m);
  const memberships = await listMemberships(req.user.id);
  const base = { month: m, today, days: eachDay(from, to) };
  if (!memberships.length) return res.json({ ...base, projects: [], events: [], offDays: [] });

  const projectIds = memberships.map((mm) => mm.project_id);
  // เผื่อช่วงเวลาไว้ข้างละ 1 วัน จะได้ไม่พลาดประชุมที่เวลาใกล้เที่ยงคืน UTC
  const windowStart = `${addDays(from, -1)}T00:00:00Z`;
  const windowEnd = `${addDays(to, 2)}T00:00:00Z`;

  const [projects, tasks, milestones, meetings, offRows] = await Promise.all([
    supabaseAdmin.from('projects').select('id, name, short_name, completed_at').in('id', projectIds).order('name').then(must),
    supabaseAdmin
      .from('tasks')
      .select('id, project_id, title, status, priority, due_date')
      .in('project_id', projectIds)
      .eq('assignee_id', req.user.id)
      .neq('status', 'cancelled')
      .gte('due_date', from)
      .lte('due_date', to)
      .then(must),
    supabaseAdmin
      .from('milestones')
      .select('id, project_id, name, status, start_date, end_date')
      .in('project_id', projectIds)
      .lte('start_date', to)
      .gte('end_date', from)
      .then(must),
    supabaseAdmin
      .from('meetings')
      .select('id, project_id, title, starts_at, ends_at, link, location, created_by')
      .in('project_id', projectIds)
      .gte('starts_at', windowStart)
      .lt('starts_at', windowEnd)
      .then(must),
    supabaseAdmin
      .from('unavailable_days')
      .select('project_id, day')
      .eq('user_id', req.user.id)
      .gte('day', from)
      .lte('day', to)
      .then(must),
  ]);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  // ประชุมที่เราอยู่ในรายชื่อผู้เข้าร่วม
  const mine = meetings.length
    ? must(
        await supabaseAdmin
          .from('meeting_attendees')
          .select('meeting_id')
          .eq('user_id', req.user.id)
          .in(
            'meeting_id',
            meetings.map((mt) => mt.id),
          ),
      ).map((a) => a.meeting_id)
    : [];

  // รวม task, milestone และประชุมเป็นรายการเดียว (ประชุมนับตามวันที่ในโซนเวลาของแอป)
  const events = [
    ...tasks.map((t) => ({
      type: 'task',
      id: t.id,
      title: t.title,
      start: t.due_date,
      end: t.due_date,
      status: t.status,
      priority: t.priority,
      project: projectRef(projectMap.get(t.project_id)),
    })),
    ...milestones.map((ms) => ({
      type: 'milestone',
      id: ms.id,
      title: ms.name,
      start: ms.start_date,
      end: ms.end_date,
      status: ms.status,
      project: projectRef(projectMap.get(ms.project_id)),
    })),
    ...meetings
      .filter((mt) => mine.includes(mt.id) || mt.created_by === req.user.id)
      .filter((mt) => {
        const day = localDate(mt.starts_at);
        return day >= from && day <= to;
      })
      .map((mt) => ({
        type: 'meeting',
        id: mt.id,
        title: mt.title,
        start: mt.starts_at,
        end: mt.ends_at,
        date: localDate(mt.starts_at),
        link: mt.link,
        location: mt.location,
        project: projectRef(projectMap.get(mt.project_id)),
      })),
  ];

  res.json({
    ...base,
    projects: projects.filter((p) => !p.completed_at).map(projectRef),
    events,
    offDays: offRows.map((o) => ({ date: o.day, project: projectRef(projectMap.get(o.project_id)) })),
  });
});

export default router;
