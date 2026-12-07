import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { UserChip } from '../../components/ui/Avatar';
import { buttonClass } from '../../components/ui/Button';
import { Panel } from '../../components/ui/Card';
import { EmptyState, ErrorState, Loading } from '../../components/ui/States';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDate } from '../../lib/dates';
import { keys } from '../../lib/queryClient';

/** ตารางงานที่ต้องตามในหน้า Home (เลยกำหนด หรือครบกำหนดภายใน 7 วัน) */
export default function FollowUpTable() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: keys.followUp, queryFn: () => api.followUp(7) });

  return (
    <Panel title="Tasks to follow up (overdue or due within 7 days)">
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title="Nothing to chase right now">Open tasks that are overdue or due within 7 days will show up here.</EmptyState>
      ) : (
        <div className="relative -mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[720px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-line text-[11px] text-muted">
                <th className="py-2 pr-3 font-semibold">Task</th>
                <th className="py-2 pr-3 font-semibold">Project</th>
                <th className="py-2 pr-3 font-semibold">Owner</th>
                <th className="py-2 pr-3 font-semibold">Due</th>
                <th className="py-2 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {data.map((task) => (
                <tr key={task.id}>
                  <td className="py-3 pr-3 font-semibold text-ink">{task.title}</td>
                  <td className="max-w-[220px] py-3 pr-3 text-body">{task.project?.name}</td>
                  <td className="py-3 pr-3">
                    <UserChip user={task.assignee} />
                  </td>
                  <td className={cn('py-3 pr-3 whitespace-nowrap', task.isOverdue ? 'font-semibold text-danger' : 'text-body')}>
                    {task.isOverdue ? `Overdue · ${formatDate(task.dueDate)}` : formatDate(task.dueDate)}
                  </td>
                  <td className="py-2 text-right">
                    <Link
                      to={`/projects/${task.projectId}/tasks?task=${task.id}`}
                      className={buttonClass({ variant: 'subtle', size: 'xs', className: 'text-primary' })}
                    >
                      View in Tasks
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
