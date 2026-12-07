import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import Modal, { ModalActions } from '../../components/ui/Modal';
import { api } from '../../lib/api';
import { confirm, errorMessage, toast } from '../../lib/feedback';
import { PRIORITY, TASK_STATUS, TASK_STATUS_ORDER } from '../../lib/labels';
import { invalidateProject } from '../../lib/queryClient';
import type { Member, Milestone, Task, TaskPriority, TaskStatus } from '../../types/api';

interface TaskEditModalProps {
  projectId: string;
  task: Task | null;
  members: Member[];
  milestones: Milestone[];
  onClose: () => void;
}

/** modal ให้ PM แก้ไขหรือลบ task */
export default function TaskEditModal({ projectId, task, members, milestones, onClose }: TaskEditModalProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={Boolean(task)} onClose={onClose} title="Edit task" size="md" busy={busy}>
      {task && <TaskForm projectId={projectId} task={task} members={members} milestones={milestones} onDone={onClose} onBusy={setBusy} />}
    </Modal>
  );
}

// ฟอร์มด้านใน modal
function TaskForm({
  projectId,
  task,
  members,
  milestones,
  onDone,
  onBusy,
}: Omit<TaskEditModalProps, 'task' | 'onClose'> & { task: Task; onDone: () => void; onBusy: (b: boolean) => void }) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [assigneeId, setAssigneeId] = useState(task.assignee?.id ?? '');
  const [dueDate, setDueDate] = useState<string | null>(task.dueDate);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [milestoneId, setMilestoneId] = useState(task.milestone?.id ?? '');
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () =>
      api.updateTask(projectId, task.id, {
        title: title.trim(),
        description: description.trim() || null,
        assigneeId: assigneeId || null,
        dueDate,
        priority,
        milestoneId: milestoneId || null,
        status,
      }),
    onMutate: () => onBusy(true),
    onSuccess: async () => {
      await invalidateProject(projectId);
      toast.success('Task saved.');
      onDone();
    },
    onError: (err) => setError(errorMessage(err)),
    onSettled: () => onBusy(false),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteTask(projectId, task.id),
    onSuccess: async () => {
      await invalidateProject(projectId);
      toast.success('Task deleted.');
      onDone();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError('Please enter a task name.');
    setError('');
    save.mutate();
  }

  async function handleDelete() {
    const ok = await confirm({ title: `Delete "${task.title}"?`, message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true });
    if (ok) remove.mutate();
  }

  const pending = save.isPending || remove.isPending;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="edit-task-title">
            Task name
          </label>
          <input id="edit-task-title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="edit-task-desc">
            Description <span className="text-sm text-muted">(optional)</span>
          </label>
          <textarea
            id="edit-task-desc"
            className="input h-auto min-h-[80px] py-2"
            value={description}
            maxLength={2000}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="edit-task-assignee">
            Assign to
          </label>
          <select id="edit-task-assignee" className="input" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="edit-task-due">
            Due
          </label>
          <DateField id="edit-task-due" value={dueDate} onChange={setDueDate} optional placeholder="No due date" />
        </div>
        <div>
          <label className="label" htmlFor="edit-task-priority">
            Priority
          </label>
          <select id="edit-task-priority" className="input" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
            {(['low', 'medium', 'high'] as const).map((p) => (
              <option key={p} value={p}>
                {PRIORITY[p].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="edit-task-status">
            Status
          </label>
          <select id="edit-task-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
            {TASK_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS[s].label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="edit-task-milestone">
            Milestone
          </label>
          <select id="edit-task-milestone" className="input" value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)}>
            <option value="">None</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <ModalActions className="justify-between">
        <div className="flex gap-4">
          <Button type="submit" disabled={pending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
          <Button variant="outline" onClick={onDone} disabled={pending}>
            Cancel
          </Button>
        </div>
        <Button variant="danger" onClick={handleDelete} disabled={pending}>
          Delete task
        </Button>
      </ModalActions>
    </form>
  );
}
