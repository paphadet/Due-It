// แท็บ Task: ฟอร์มมอบหมายงาน, Gantt chart และบอร์ด Kanban
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Chip } from '../../components/ui/Card';
import { ErrorState, Loading } from '../../components/ui/States';
import { useUser } from '../../features/auth/AuthContext';
import GanttChart from '../../features/milestones/GanttChart';
import { useProjectOutlet } from '../../features/projects/hooks';
import AssignTaskForm from '../../features/tasks/AssignTaskForm';
import KanbanBoard from '../../features/tasks/KanbanBoard';
import TaskEditModal from '../../features/tasks/TaskEditModal';
import { api } from '../../lib/api';
import { keys } from '../../lib/queryClient';
import type { Task } from '../../types/api';

export default function TasksTab() {
  const { project, isPm } = useProjectOutlet();
  const me = useUser();
  const [params, setParams] = useSearchParams();
  const highlightedId = params.get('task');
  const [assignee, setAssignee] = useState<string>('all');
  const [editing, setEditing] = useState<Task | null>(null);

  const tasks = useQuery({ queryKey: keys.tasks(project.id), queryFn: () => api.tasks(project.id) });
  const milestones = useQuery({ queryKey: keys.milestones(project.id, false), queryFn: () => api.milestones(project.id) });

  // มาจากปุ่ม "View in Tasks": แสดงงานของทุกคนเพื่อให้เห็นการ์ด แล้วเลื่อนไปที่การ์ดนั้น
  useEffect(() => {
    if (!highlightedId || !tasks.data) return;
    setAssignee('all');
    const timer = window.setTimeout(() => {
      document.getElementById(`task-${highlightedId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }, 50);
    const clear = window.setTimeout(() => {
      setParams((p) => {
        p.delete('task');
        return p;
      }, { replace: true });
    }, 4000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, [highlightedId, tasks.data, setParams]);

  if (tasks.isLoading) return <Loading />;
  if (tasks.error || !tasks.data) return <ErrorState error={tasks.error} onRetry={tasks.refetch} />;

  const shown =
    assignee === 'all'
      ? tasks.data
      : assignee === 'none'
        ? tasks.data.filter((t) => !t.assignee)
        : tasks.data.filter((t) => t.assignee?.id === assignee);
  const people = [...project.members].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0));

  return (
    <div className="space-y-6">
      {isPm && <AssignTaskForm project={project} milestones={milestones.data ?? []} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Show tasks for">
          <span className="shrink-0 text-[12px] font-semibold text-ink">Show tasks for</span>
          <Chip size="sm" active={assignee === 'all'} onClick={() => setAssignee('all')}>
            Everyone
          </Chip>
          {people.map((m) => (
            <Chip key={m.id} size="sm" active={assignee === m.id} onClick={() => setAssignee(m.id)}>
              {m.id === me.id ? 'Me' : m.displayName}
            </Chip>
          ))}
          {tasks.data.some((t) => !t.assignee) && (
            <Chip size="sm" active={assignee === 'none'} onClick={() => setAssignee('none')}>
              Unassigned
            </Chip>
          )}
        </div>
        <p className="text-[11px] text-muted">
          {isPm ? 'Drag a card to another column to change its status' : 'Drag your own cards to another column to change their status'}
        </p>
      </div>

      <KanbanBoard projectId={project.id} tasks={shown} isPm={isPm} highlightedId={highlightedId} onEdit={setEditing} />

      {milestones.data && <GanttChart milestones={milestones.data} />}

      {isPm && (
        <TaskEditModal
          projectId={project.id}
          task={editing}
          members={project.members}
          milestones={milestones.data ?? []}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
