import { diffDays } from '../lib/dates.js';

// Pure calculations behind the dashboards. Every page gets its numbers
// from here so Home, Projects and the project Dashboard always agree.

export const OPEN_STATUSES = ['todo', 'in_progress', 'review'];

/** At risk when actual progress is this many points behind the schedule. */
export const AT_RISK_GAP = 15;

export const isOpen = (task) => OPEN_STATUSES.includes(task.status);

export const isOverdue = (task, today) => isOpen(task) && Boolean(task.due_date) && task.due_date < today;

export function taskCounts(tasks, today) {
  const active = tasks.filter((t) => t.status !== 'cancelled');
  const done = active.filter((t) => t.status === 'done').length;
  return {
    total: active.length,
    done,
    open: active.length - done,
    overdue: active.filter((t) => isOverdue(t, today)).length,
  };
}

export const percent = (part, whole) => (whole > 0 ? Math.round((part * 100) / whole) : 0);

/** How far through its schedule a project should be today (0–100). */
export function expectedProgress(startDate, endDate, today) {
  if (today <= startDate) return 0;
  if (today >= endDate) return 100;
  return percent(diffDays(today, startDate), diffDays(endDate, startDate));
}

export function projectStatus(project, tasks, today) {
  if (project.completed_at) return 'completed';
  const started = tasks.some((t) => t.status !== 'todo' && t.status !== 'cancelled');
  if (today < project.start_date && !started) return 'not_started';
  return 'in_progress';
}

/**
 * Only projects in progress have a health:
 *  delayed  – past the end date, or a milestone is past its end date and not done
 *  at_risk  – an overdue task, or progress more than AT_RISK_GAP points behind schedule
 *  on_track – otherwise
 */
export function projectHealth({ project, status, progress, expected, overdue, milestones, today }) {
  if (status !== 'in_progress') return null;
  if (today > project.end_date) return 'delayed';
  if (milestones.some((m) => m.status !== 'done' && m.end_date < today)) return 'delayed';
  if (overdue > 0 || progress < expected - AT_RISK_GAP) return 'at_risk';
  return 'on_track';
}

/** Everything the project cards, summary tiles and timeline need. */
export function summarizeProject(project, tasks, milestones, today) {
  const counts = taskCounts(tasks, today);
  const progress = percent(counts.done, counts.total);
  const expected = expectedProgress(project.start_date, project.end_date, today);
  const status = projectStatus(project, tasks, today);
  return {
    status,
    health: projectHealth({ project, status, progress, expected, overdue: counts.overdue, milestones, today }),
    progress,
    expectedProgress: expected,
    daysLeft: diffDays(project.end_date, today),
    tasks: counts,
    milestones: {
      total: milestones.length,
      done: milestones.filter((m) => m.status === 'done').length,
    },
  };
}

/** Counts for the Home tiles and filter chips. */
export function countProjects(summaries) {
  const counts = {
    all: summaries.length,
    inProgress: 0,
    notStarted: 0,
    completed: 0,
    needAttention: 0,
    onTrack: 0,
    atRisk: 0,
    delayed: 0,
  };
  for (const p of summaries) {
    if (p.status === 'in_progress') counts.inProgress += 1;
    if (p.status === 'not_started') counts.notStarted += 1;
    if (p.status === 'completed') counts.completed += 1;
    if (p.health === 'on_track') counts.onTrack += 1;
    if (p.health === 'at_risk') counts.atRisk += 1;
    if (p.health === 'delayed') counts.delayed += 1;
  }
  counts.needAttention = counts.atRisk + counts.delayed;
  return counts;
}

/** Task progress of one milestone (cancelled tasks are ignored). */
export function milestoneProgress(milestoneId, tasks) {
  const own = tasks.filter((t) => t.milestone_id === milestoneId && t.status !== 'cancelled');
  const done = own.filter((t) => t.status === 'done').length;
  return { taskTotal: own.length, taskDone: done, progress: percent(done, own.length) };
}
