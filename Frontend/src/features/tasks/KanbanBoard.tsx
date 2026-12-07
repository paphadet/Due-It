import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useState, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { TASK_STATUS, TASK_STATUS_ORDER } from '../../lib/labels';
import type { Task, TaskStatus } from '../../types/api';
import { useUser } from '../auth/AuthContext';
import { useMoveTask } from './hooks';
import TaskCard from './TaskCard';

interface KanbanBoardProps {
  projectId: string;
  tasks: Task[];
  isPm: boolean;
  highlightedId?: string | null;
  onEdit: (task: Task) => void;
}

// คอลัมน์ของสถานะหนึ่ง (เป็นจุดวางการ์ดที่ลากมา)
function Column({ status, count, children }: { status: TaskStatus; count: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const meta = TASK_STATUS[status];
  return (
    <section
      ref={setNodeRef}
      aria-label={meta.label}
      className={cn(
        'flex min-h-[260px] flex-col rounded-2xl bg-surface p-2.5 transition-colors',
        isOver && 'bg-primary-50 ring-2 ring-primary/30',
      )}
    >
      <header className="mb-2.5 flex items-center gap-2 px-1.5 pt-1">
        <span className={cn('size-2 rounded-full', meta.dot)} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-bold text-ink">{meta.label}</h3>
          <p className="text-[10px] text-muted">{meta.sub}</p>
        </div>
        <span className="flex size-6 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-ink">{count}</span>
      </header>
      <div className="flex flex-1 flex-col gap-2.5">{children}</div>
    </section>
  );
}

// การ์ด task ที่ลากได้
function DraggableTask(props: {
  task: Task;
  canMove: boolean;
  canEdit: boolean;
  highlighted: boolean;
  onStatusChange: (s: TaskStatus) => void;
  onEdit: () => void;
}) {
  const { task, canMove } = props;
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: task.id, disabled: !canMove });
  return <TaskCard ref={setNodeRef} {...(canMove ? { ...attributes, ...listeners } : {})} {...props} dragging={isDragging} />;
}

/** บอร์ด Kanban 5 คอลัมน์ตามสถานะ PM ย้ายการ์ดได้ทุกใบ สมาชิกย้ายได้แค่ของตัวเอง */
export default function KanbanBoard({ projectId, tasks, isPm, highlightedId, onEdit }: KanbanBoardProps) {
  const me = useUser();
  const move = useMoveTask(projectId);
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const canMove = (t: Task) => isPm || t.assignee?.id === me.id;
  const byStatus = (status: TaskStatus) => tasks.filter((t) => t.status === status).sort((a, b) => a.position - b.position);
  const active = activeId ? tasks.find((t) => t.id === activeId) : null;

  function changeStatus(task: Task, status: TaskStatus) {
    if (status !== task.status) move.mutate({ taskId: task.id, status });
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const task = tasks.find((t) => t.id === e.active.id);
    const target = e.over?.id as TaskStatus | undefined;
    if (task && target) changeStatus(task, target);
  }

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[900px] grid-cols-5 gap-2.5">
          {TASK_STATUS_ORDER.map((status) => {
            const list = byStatus(status);
            return (
              <Column key={status} status={status} count={list.length}>
                {list.map((task) => (
                  <DraggableTask
                    key={task.id}
                    task={task}
                    canMove={canMove(task)}
                    canEdit={isPm}
                    highlighted={task.id === highlightedId}
                    onStatusChange={(s) => changeStatus(task, s)}
                    onEdit={() => onEdit(task)}
                  />
                ))}
              </Column>
            );
          })}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? <TaskCard task={active} canMove canEdit={false} overlay className="w-[200px]" /> : null}
      </DragOverlay>
    </DndContext>
  );
}
