// ชื่อที่แสดงและสีของสถานะต่างๆ (task, ความสำคัญ, milestone, สุขภาพโปรเจกต์)
import type { MilestoneStatus, ProjectHealth, ProjectStatus, TaskPriority, TaskStatus } from '../types/api';

export const TASK_STATUS: Record<TaskStatus, { label: string; sub: string; dot: string; badge: string }> = {
  todo: { label: 'To Do', sub: 'To do', dot: 'bg-idle', badge: 'bg-idle-bg text-idle' },
  in_progress: { label: 'In Progress', sub: 'Doing', dot: 'bg-progress', badge: 'bg-progress-bg text-progress' },
  review: { label: 'Review', sub: 'In review', dot: 'bg-review', badge: 'bg-review-bg text-[#8a6418]' },
  done: { label: 'Done', sub: 'Done', dot: 'bg-done', badge: 'bg-done-bg text-done' },
  cancelled: { label: 'Cancel', sub: 'Cancel', dot: 'bg-blocked', badge: 'bg-blocked-bg text-blocked' },
};

export const TASK_STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'review', 'done', 'cancelled'];

export const PRIORITY: Record<TaskPriority, { label: string; badge: string }> = {
  high: { label: 'High', badge: 'bg-blocked-bg text-blocked' },
  medium: { label: 'Medium', badge: 'bg-review-bg text-[#8a6418]' },
  low: { label: 'Low', badge: 'bg-progress-bg text-progress' },
};

export const MILESTONE_STATUS: Record<MilestoneStatus, { label: string; badge: string; bar: string }> = {
  not_started: {
    label: 'Not started',
    badge: 'bg-idle-bg text-idle',
    bar: 'border border-dashed border-muted/60 bg-idle-bg',
  },
  in_progress: { label: 'In progress', badge: 'bg-progress-bg text-progress', bar: 'bg-progress' },
  in_review: { label: 'In review', badge: 'bg-review-bg text-[#8a6418]', bar: 'bg-review' },
  done: { label: 'Done', badge: 'bg-done-bg text-done', bar: 'bg-done' },
  blocked: { label: 'Blocked', badge: 'bg-blocked-bg text-blocked', bar: 'bg-blocked' },
};

export const MILESTONE_STATUS_ORDER: MilestoneStatus[] = ['not_started', 'in_progress', 'in_review', 'done', 'blocked'];

export const HEALTH: Record<ProjectHealth, { label: string; dot: string; text: string }> = {
  on_track: { label: 'On track', dot: 'bg-done', text: 'text-done' },
  at_risk: { label: 'At risk', dot: 'bg-review', text: 'text-[#8a6418]' },
  delayed: { label: 'Delayed', dot: 'bg-blocked', text: 'text-blocked' },
};

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; dot: string }> = {
  not_started: { label: 'Not started', dot: 'bg-muted' },
  in_progress: { label: 'In progress', dot: 'bg-progress' },
  completed: { label: 'Completed', dot: 'bg-done' },
};

/** สีจุดของโปรเจกต์ในไทม์ไลน์: ถ้ากำลังทำใช้สีตามสุขภาพ ไม่งั้นใช้สีตามสถานะ */
export const projectDot = (p: { status: ProjectStatus; health: ProjectHealth | null }) =>
  p.health ? HEALTH[p.health].dot : PROJECT_STATUS[p.status].dot;
