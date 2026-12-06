// ตัวช่วยเกี่ยวกับ task ที่หลาย route ใช้ร่วมกัน
import { supabaseAdmin } from '../lib/supabase.js';
import { must, unique } from '../lib/db.js';
import { todayISO } from '../lib/dates.js';
import { findProfilesByIds } from '../lib/profiles.js';
import { PROJECT_COLUMNS, TASK_COLUMNS, toTask } from './serialize.js';

// แปลงแถว task เป็นรูปแบบ API พร้อมเติมข้อมูลผู้รับผิดชอบ, milestone (และโปรเจกต์ ถ้าขอ)
export async function hydrateTasks(rows, { withProject = false, today = todayISO() } = {}) {
  if (!rows.length) return [];
  const milestoneIds = unique(rows.map((r) => r.milestone_id));
  const projectIds = withProject ? unique(rows.map((r) => r.project_id)) : [];

  const [profiles, milestoneRows, projectRows] = await Promise.all([
    findProfilesByIds(rows.map((r) => r.assignee_id)),
    milestoneIds.length
      ? supabaseAdmin.from('milestones').select('id, name').in('id', milestoneIds).then(must)
      : [],
    projectIds.length ? supabaseAdmin.from('projects').select(PROJECT_COLUMNS).in('id', projectIds).then(must) : [],
  ]);

  const milestones = new Map(milestoneRows.map((m) => [m.id, m]));
  const projects = withProject ? new Map(projectRows.map((p) => [p.id, p])) : null;
  return rows.map((row) => toTask(row, { profiles, milestones, projects, today }));
}

export async function getTaskRow(projectId, taskId) {
  return must(
    await supabaseAdmin.from('tasks').select(TASK_COLUMNS).eq('project_id', projectId).eq('id', taskId).maybeSingle(),
  );
}

// ตำแหน่งสำหรับการ์ดที่วางไว้ล่างสุดของคอลัมน์ Kanban
export async function nextPosition(projectId, status) {
  const row = must(
    await supabaseAdmin
      .from('tasks')
      .select('position')
      .eq('project_id', projectId)
      .eq('status', status)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  return (row?.position ?? 0) + 1;
}

// ชื่อสถานะที่ใช้ในข้อความแจ้งเตือน
export const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  done: 'Done',
  cancelled: 'Cancelled',
};
