import { durationDays } from '../lib/dates.js';
import { toUserLite } from '../lib/profiles.js';
import { isOverdue, milestoneProgress } from './stats.js';

// แปลงแถวจากฐานข้อมูล (snake_case) เป็นรูปแบบที่ API ส่งกลับ (camelCase)

// คอลัมน์ที่ select จากแต่ละตาราง
export const PROJECT_COLUMNS =
  'id, name, short_name, client, start_date, end_date, completed_at, created_by, created_at';

export const TASK_COLUMNS =
  'id, project_id, milestone_id, title, description, assignee_id, status, priority, due_date, position, completed_at, created_at, updated_at';

export const MILESTONE_COLUMNS =
  'id, project_id, name, owner_id, start_date, end_date, status, status_note, status_updated_by, status_updated_at, created_at';

export const MEETING_COLUMNS =
  'id, project_id, title, starts_at, ends_at, location, link, summary, decisions, created_by, created_at';

export const projectRef = (p) => (p ? { id: p.id, name: p.name, shortName: p.short_name } : null);

export function toMember(profile, role) {
  const user = toUserLite(profile);
  return user ? { ...user, role } : null;
}

// รายชื่อสมาชิก เรียง PM ก่อน แล้วตามวันที่เข้าร่วม
export function toMembers(memberRows, profiles) {
  return [...memberRows]
    .sort((a, b) => (a.role === b.role ? a.joined_at.localeCompare(b.joined_at) : a.role === 'pm' ? -1 : 1))
    .map((m) => toMember(profiles.get(m.user_id), m.role))
    .filter(Boolean);
}

export function toTask(row, { profiles, milestones, projects, today }) {
  const milestone = row.milestone_id ? milestones?.get(row.milestone_id) : null;
  return {
    id: row.id,
    projectId: row.project_id,
    project: projects ? projectRef(projects.get(row.project_id)) : undefined,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    position: row.position,
    isOverdue: isOverdue(row, today),
    assignee: toUserLite(profiles.get(row.assignee_id)),
    milestone: milestone ? { id: milestone.id, name: milestone.name } : null,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// milestone พร้อมความคืบหน้าที่คิดจาก task
export function toMilestone(row, { tasks, profiles }) {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    owner: toUserLite(profiles.get(row.owner_id)),
    startDate: row.start_date,
    endDate: row.end_date,
    durationDays: durationDays(row.start_date, row.end_date),
    status: row.status,
    statusNote: row.status_note,
    statusUpdatedBy: toUserLite(profiles.get(row.status_updated_by)),
    statusUpdatedAt: row.status_updated_at,
    ...milestoneProgress(row.id, tasks),
  };
}

export function toActionItem(row, profiles) {
  return {
    id: row.id,
    description: row.description,
    owner: toUserLite(profiles.get(row.owner_id)),
    dueDate: row.due_date,
    taskId: row.task_id,
  };
}
