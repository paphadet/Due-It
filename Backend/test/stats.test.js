// เทสต์ฟังก์ชันวันที่ และการคำนวณสถิติใน services/stats.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, diffDays, durationDays, eachDay, localDate, monthBounds } from '../src/lib/dates.js';
import {
  countProjects,
  expectedProgress,
  milestoneProgress,
  projectHealth,
  summarizeProject,
  taskCounts,
} from '../src/services/stats.js';

const TODAY = '2026-09-25';
const project = { start_date: '2026-09-01', end_date: '2026-12-31', completed_at: null };
const task = (status, due_date = null, milestone_id = null) => ({ status, due_date, milestone_id });

test('date helpers', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(diffDays('2026-12-31', '2026-12-01'), 30);
  assert.equal(durationDays('2026-09-01', '2026-09-18'), 18); // ตรงกับตาราง milestone ใน Figma
  assert.equal(durationDays('2026-09-14', '2026-10-09'), 26);
  assert.deepEqual(monthBounds('2026-02'), { from: '2026-02-01', to: '2026-02-28' });
  assert.equal(eachDay('2026-09-01', '2026-09-30').length, 30);
  // 23:30 UTC ที่กรุงเทพฯ เป็นวันถัดไปแล้ว
  assert.equal(localDate('2026-12-04T23:30:00Z', 'Asia/Bangkok'), '2026-12-05');
});

test('task counts ignore cancelled tasks', () => {
  const counts = taskCounts(
    [task('done'), task('done'), task('todo', '2026-09-20'), task('review', '2026-09-30'), task('cancelled', '2026-09-01')],
    TODAY,
  );
  assert.deepEqual(counts, { total: 4, done: 2, open: 2, overdue: 1 });
});

test('expected progress follows the calendar', () => {
  assert.equal(expectedProgress('2026-09-01', '2026-12-31', '2026-08-01'), 0);
  assert.equal(expectedProgress('2026-09-01', '2026-12-31', '2027-01-05'), 100);
  assert.equal(expectedProgress('2026-09-01', '2026-09-11', '2026-09-06'), 50);
});

test('health: on track, at risk, delayed', () => {
  const base = { project, status: 'in_progress', milestones: [], today: TODAY };
  assert.equal(projectHealth({ ...base, progress: 20, expected: 20, overdue: 0 }), 'on_track');
  assert.equal(projectHealth({ ...base, progress: 20, expected: 34, overdue: 0 }), 'on_track'); // ช้ากว่าแผน 14 จุด
  assert.equal(projectHealth({ ...base, progress: 20, expected: 36, overdue: 0 }), 'at_risk'); // ช้ากว่าแผน 16 จุด
  assert.equal(projectHealth({ ...base, progress: 90, expected: 20, overdue: 1 }), 'at_risk');
  assert.equal(
    projectHealth({ ...base, progress: 90, expected: 20, overdue: 0, milestones: [{ status: 'in_progress', end_date: '2026-09-20' }] }),
    'delayed',
  );
  assert.equal(
    projectHealth({ ...base, project: { ...project, end_date: '2026-09-24' }, progress: 90, expected: 100, overdue: 0 }),
    'delayed',
  );
  assert.equal(projectHealth({ ...base, status: 'completed', progress: 100, expected: 100, overdue: 0 }), null);
});

test('project status', () => {
  const future = { ...project, start_date: '2026-10-01' };
  assert.equal(summarizeProject(future, [task('todo')], [], TODAY).status, 'not_started');
  assert.equal(summarizeProject(future, [task('in_progress')], [], TODAY).status, 'in_progress');
  assert.equal(summarizeProject({ ...project, completed_at: '2026-09-20T00:00:00Z' }, [], [], TODAY).status, 'completed');
});

test('summary matches the Figma Stroke card: 4 of 10 done, 2 overdue', () => {
  const tasks = [
    ...Array.from({ length: 4 }, () => task('done')),
    task('in_progress', '2026-10-01'),
    task('in_progress', '2026-10-05'),
    task('review', '2026-10-09'),
    task('todo', '2026-09-20'),
    task('todo', '2026-09-24'),
    task('todo', '2026-11-01'),
  ];
  const milestones = [
    { status: 'done', end_date: '2026-09-10' },
    { status: 'done', end_date: '2026-09-15' },
    { status: 'in_progress', end_date: '2026-10-30' },
    { status: 'not_started', end_date: '2026-12-01' },
  ];
  const s = summarizeProject(project, tasks, milestones, TODAY);
  assert.equal(s.progress, 40);
  assert.equal(s.tasks.overdue, 2);
  assert.deepEqual(s.milestones, { total: 4, done: 2 });
  assert.equal(s.daysLeft, 97);
  assert.equal(s.health, 'at_risk');
});

test('counts for the Home tiles', () => {
  const counts = countProjects([
    { status: 'in_progress', health: 'on_track' },
    { status: 'in_progress', health: 'at_risk' },
    { status: 'in_progress', health: 'delayed' },
    { status: 'not_started', health: null },
    { status: 'completed', health: null },
  ]);
  assert.equal(counts.all, 5);
  assert.equal(counts.inProgress, 3);
  assert.equal(counts.needAttention, 2);
  assert.equal(counts.onTrack, 1);
});

test('milestone progress', () => {
  const tasks = [task('done', null, 'm1'), task('todo', null, 'm1'), task('cancelled', null, 'm1'), task('done', null, 'm2')];
  assert.deepEqual(milestoneProgress('m1', tasks), { taskTotal: 2, taskDone: 1, progress: 50 });
  assert.deepEqual(milestoneProgress('m3', tasks), { taskTotal: 0, taskDone: 0, progress: 0 });
});
