import { forwardRef, type HTMLAttributes } from 'react';
import { UserChip } from '../../components/ui/Avatar';
import { PriorityBadge } from '../../components/ui/Badge';
import { EditIcon } from '../../components/icons';
import { cn } from '../../lib/cn';
import { formatShortDate } from '../../lib/dates';
import { TASK_STATUS, TASK_STATUS_ORDER } from '../../lib/labels';
import type { Task, TaskStatus } from '../../types/api';

interface TaskCardProps extends HTMLAttributes<HTMLDivElement> {
  task: Task;
  canMove: boolean;
  canEdit: boolean;
  onStatusChange?: (status: TaskStatus) => void;
  onEdit?: () => void;
  highlighted?: boolean;
  dragging?: boolean;
  overlay?: boolean;
}

/** การ์ด Kanban หนึ่งใบ: ชื่องาน ความสำคัญ milestone ผู้รับผิดชอบ วันครบกำหนด และตัวเลือกสถานะ */
const TaskCard = forwardRef<HTMLDivElement, TaskCardProps>(function TaskCard(
  { task, canMove, canEdit, onStatusChange, onEdit, highlighted, dragging, overlay, className, ...rest },
  ref,
) {
  const cancelled = task.status === 'cancelled';
  return (
    <div
      ref={ref}
      id={`task-${task.id}`}
      className={cn(
        'rounded-xl border border-line bg-white p-3 text-[12px] shadow-[0_1px_2px_rgb(15_35_70/0.05)] transition-shadow',
        canMove && 'cursor-grab touch-none active:cursor-grabbing',
        highlighted && 'ring-2 ring-primary ring-offset-2',
        dragging && 'opacity-40',
        overlay && 'rotate-1 shadow-[0_16px_36px_rgb(15_35_70/0.22)]',
        className,
      )}
      {...rest}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn('text-[13px] leading-snug font-semibold text-ink', cancelled && 'text-muted line-through')}>{task.title}</p>
        {canEdit && onEdit && (
          <button
            type="button"
            onClick={onEdit}
            onPointerDown={(e) => e.stopPropagation()}
            className="-mt-0.5 -mr-1 shrink-0 rounded-md p-1 text-muted hover:bg-surface hover:text-navy"
            aria-label={`Edit ${task.title}`}
          >
            <EditIcon size={14} />
          </button>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={task.priority} />
      </div>
      {task.milestone && <p className="mt-1.5 truncate text-[11px] text-muted">{task.milestone.name}</p>}
      <div className="mt-2">
        <UserChip user={task.assignee} />
      </div>
      <p className={cn('mt-2 text-[11px]', task.isOverdue ? 'font-semibold text-danger' : 'text-muted')}>
        {task.dueDate ? `${task.isOverdue ? 'Overdue · ' : 'Due '}${formatShortDate(task.dueDate)}` : 'No due date'}
      </p>
      {canMove && onStatusChange ? (
        <select
          className="input-sm mt-2.5 h-8 text-[11px]"
          value={task.status}
          onChange={(e) => onStatusChange(e.target.value as TaskStatus)}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          aria-label={`Status of ${task.title}`}
        >
          {TASK_STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS[s].label}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
});

export default TaskCard;
