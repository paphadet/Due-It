// ตัวช่วยเกี่ยวกับโปรเจกต์และสมาชิก
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { todayISO } from '../lib/dates.js';
import { findProfilesByIds } from '../lib/profiles.js';
import { badRequest } from '../lib/httpError.js';
import { PROJECT_COLUMNS, toMembers } from './serialize.js';
import { summarizeProject } from './stats.js';

// โปรเจกต์ที่ผู้ใช้เป็นสมาชิก: [{ project_id, role }]
export async function listMemberships(userId) {
  return must(await supabaseAdmin.from('project_members').select('project_id, role').eq('user_id', userId));
}

// สมาชิกทั้งหมดของโปรเจกต์
export async function listMemberRows(projectId) {
  return must(
    await supabaseAdmin.from('project_members').select('project_id, user_id, role, joined_at').eq('project_id', projectId),
  );
}

export async function isMember(projectId, userId) {
  const row = must(
    await supabaseAdmin
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle(),
  );
  return Boolean(row);
}

// ตอบ 400 ถ้ามี id ไหนไม่ได้เป็นสมาชิกของโปรเจกต์
export async function assertMembers(projectId, userIds, message, field) {
  const wanted = unique(userIds);
  if (!wanted.length) return;
  const rows = must(
    await supabaseAdmin.from('project_members').select('user_id').eq('project_id', projectId).in('user_id', wanted),
  );
  if (rows.length !== wanted.length) throw badRequest(message, field);
}

// id ของ PM ทุกคนในโปรเจกต์ (ใช้ส่งแจ้งเตือนหา PM)
export async function pmIds(projectId) {
  const rows = must(
    await supabaseAdmin.from('project_members').select('user_id').eq('project_id', projectId).eq('role', 'pm'),
  );
  return rows.map((r) => r.user_id);
}

// สร้างข้อมูลสรุปของหลายโปรเจกต์ ดึงข้อมูลรอบเดียวแล้วแยกตามโปรเจกต์
export async function buildSummaries(memberships, today = todayISO()) {
  const ids = unique(memberships.map((m) => m.project_id));
  if (!ids.length) return [];

  const [projects, tasks, milestones, members] = (
    await Promise.all([
      supabaseAdmin.from('projects').select(PROJECT_COLUMNS).in('id', ids),
      supabaseAdmin.from('tasks').select('id, project_id, milestone_id, status, due_date').in('project_id', ids),
      supabaseAdmin.from('milestones').select('id, project_id, status, end_date').in('project_id', ids),
      supabaseAdmin.from('project_members').select('project_id, user_id, role, joined_at').in('project_id', ids),
    ])
  ).map(must);

  const profiles = await findProfilesByIds(members.map((m) => m.user_id));
  const roleOf = new Map(memberships.map((m) => [m.project_id, m.role]));

  return projects.map((p) =>
    toProjectSummary(p, {
      role: roleOf.get(p.id),
      tasks: tasks.filter((t) => t.project_id === p.id),
      milestones: milestones.filter((m) => m.project_id === p.id),
      members: toMembers(
        members.filter((m) => m.project_id === p.id),
        profiles,
      ),
      today,
    }),
  );
}

// รวมข้อมูลโปรเจกต์ บทบาทของเรา สถิติ และสมาชิกไว้ในก้อนเดียว
export function toProjectSummary(p, { role, tasks, milestones, members, today }) {
  return {
    id: p.id,
    name: p.name,
    shortName: p.short_name,
    client: p.client,
    startDate: p.start_date,
    endDate: p.end_date,
    completedAt: p.completed_at,
    createdAt: p.created_at,
    myRole: role,
    ...summarizeProject(p, tasks, milestones, today),
    members,
  };
}
