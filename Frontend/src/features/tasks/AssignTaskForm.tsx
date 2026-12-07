import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import { api } from '../../lib/api';
import { errorMessage, toast } from '../../lib/feedback';
import { PRIORITY } from '../../lib/labels';
import { invalidateProject } from '../../lib/queryClient';
import type { Milestone, ProjectSummary, TaskPriority } from '../../types/api';

/** ฟอร์ม "Assign a new task" มอบหมายงานใหม่ (PM เท่านั้น) */
export default function AssignTaskForm({ project, milestones }: { project: ProjectSummary; milestones: Milestone[] }) {
  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [milestoneId, setMilestoneId] = useState('');
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: () =>
      api.createTask(project.id, {
        title: title.trim(),
        assigneeId: assigneeId || null,
        dueDate,
        priority,
        milestoneId: milestoneId || null,
      }),
    onSuccess: async (task) => {
      setTitle('');
      setDueDate(null);
      await invalidateProject(project.id);
      toast.success(task.assignee ? `Task assigned to ${task.assignee.displayName}.` : 'Task added.');
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError('Please enter a task name.');
    setError('');
    create.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card px-5 py-4">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-[14px] font-bold text-ink">Assign a new task</h2>
        <Badge className="bg-primary-100 text-navy">Project Manager</Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_auto] lg:items-end">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="label-sm" htmlFor="task-title">
            Task name
          </label>
          <input
            id="task-title"
            className="input-sm"
            placeholder="e.g. Design the Settings page"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label-sm" htmlFor="task-assignee">
            Assign to
          </label>
          <select id="task-assignee" className="input-sm" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Unassigned</option>
            {project.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-sm" htmlFor="task-due">
            Due
          </label>
          <DateField id="task-due" className="input-sm" value={dueDate} onChange={setDueDate} optional placeholder="No due date" />
        </div>
        <div>
          <label className="label-sm" htmlFor="task-priority">
            Priority
          </label>
          <select id="task-priority" className="input-sm" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
            {(['low', 'medium', 'high'] as const).map((p) => (
              <option key={p} value={p}>
                {PRIORITY[p].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-sm" htmlFor="task-milestone">
            Milestone
          </label>
          <select id="task-milestone" className="input-sm" value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)}>
            <option value="">None</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="navy" size="sm" disabled={create.isPending}>
          {create.isPending ? 'Assigning…' : 'Assign'}
        </Button>
      </div>
      {error && (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
