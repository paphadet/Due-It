// ป้ายสถานะ (badge) ของ task, ความสำคัญ และ milestone
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { MILESTONE_STATUS, PRIORITY, TASK_STATUS } from '../../lib/labels';
import type { MilestoneStatus, TaskPriority, TaskStatus } from '../../types/api';

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap', className)}>
      {children}
    </span>
  );
}

export const TaskStatusBadge = ({ status }: { status: TaskStatus }) => (
  <Badge className={TASK_STATUS[status].badge}>{status === 'cancelled' ? 'Cancelled' : TASK_STATUS[status].label}</Badge>
);

export const PriorityBadge = ({ priority }: { priority: TaskPriority }) => (
  <Badge className={PRIORITY[priority].badge}>Priority: {PRIORITY[priority].label}</Badge>
);

export const MilestoneStatusBadge = ({ status }: { status: MilestoneStatus }) => (
  <Badge className={MILESTONE_STATUS[status].badge}>{MILESTONE_STATUS[status].label}</Badge>
);
