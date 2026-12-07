// แท็บ Dashboard ของโปรเจกต์: ความคืบหน้า, milestone, ภาระงานของทีม, ประชุมล่าสุด และงานใกล้ครบกำหนด
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { UserChip } from '../../components/ui/Avatar';
import { MilestoneStatusBadge, TaskStatusBadge } from '../../components/ui/Badge';
import { buttonClass } from '../../components/ui/Button';
import { Panel, StatCard } from '../../components/ui/Card';
import ProgressBar from '../../components/ui/ProgressBar';
import { EmptyState, ErrorState, Loading } from '../../components/ui/States';
import { useProjectOutlet } from '../../features/projects/hooks';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDate, formatRange, localDate } from '../../lib/dates';
import { HEALTH } from '../../lib/labels';
import { keys } from '../../lib/queryClient';

const linkButton = buttonClass({ variant: 'subtle', size: 'xs', className: 'text-primary' });

export default function DashboardTab() {
  const { project } = useProjectOutlet();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.dashboard(project.id),
    queryFn: () => api.dashboard(project.id),
  });

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;

  const p = data.project;
  const maxLoad = Math.max(1, ...data.workload.map((w) => w.openTasks));
  const health = p.health ? HEALTH[p.health] : null;

  return (
    <div className="space-y-8">
      <div className="grid gap-5 sm:grid-cols-3 sm:gap-8">
        <StatCard highlight title="Overall Progress" value={`${p.progress}%`}>
          <ProgressBar
            value={p.progress}
            className="mt-3"
            trackClassName="bg-white"
            barClassName="bg-navy-900"
            label="Overall progress"
          />
          {health && (
            <p className="mt-2 text-[12px] text-white/85">
              {health.label} · planned {p.expectedProgress}% by today
            </p>
          )}
        </StatCard>
        <StatCard title="Total Tasks" value={p.tasks.total} sub={`Done ${p.tasks.done} / To do ${p.tasks.total - p.tasks.done}`} />
        {p.status === 'completed' ? (
          <StatCard title="Status" value="Completed" sub={`Delivery Date ${formatDate(p.endDate)}`} />
        ) : (
          <StatCard
            title={p.daysLeft >= 0 ? 'Time Left until due date' : 'Days past due date'}
            value={<span className={cn(p.daysLeft < 0 && 'text-danger')}>{Math.abs(p.daysLeft)}</span>}
            sub={
              <>
                Delivery Date <span className="font-semibold">{formatDate(p.endDate)}</span>
              </>
            }
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Milestones"
          aside={
            <Link to="../milestones" className={linkButton}>
              View Gantt chart
            </Link>
          }
        >
          {data.milestones.length ? (
            <ul className="space-y-3.5">
              {data.milestones.map((m) => (
                <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1fr)_96px_minmax(80px,120px)_40px]">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">{m.name}</p>
                    <p className="truncate text-[11px] text-muted">
                      {formatRange(m.startDate, m.endDate)}
                      {m.owner && ` · ${m.owner.displayName}`}
                    </p>
                  </div>
                  <div>
                    <MilestoneStatusBadge status={m.status} />
                  </div>
                  <ProgressBar value={m.progress} className="hidden h-1.5 sm:block" barClassName="bg-navy" label={`${m.name} progress`} />
                  <span className="hidden text-right text-[12px] font-semibold text-ink sm:block">{m.progress}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No milestones yet">Plan the project phases in Milestone / Gantt.</EmptyState>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Team workload" aside="Open tasks">
            {data.workload.length ? (
              <ul className="space-y-3">
                {data.workload.map(({ user, openTasks }) => (
                  <li key={user.id} className="grid grid-cols-[minmax(0,90px)_1fr_56px] items-center gap-3 text-[12px]">
                    <span className="truncate font-medium text-ink" title={user.displayName}>
                      {user.displayName}
                    </span>
                    <ProgressBar value={(openTasks / maxLoad) * 100} className="h-1.5" barClassName="bg-navy" label={`${user.displayName} workload`} />
                    <span className="text-right text-muted">
                      {openTasks} {openTasks === 1 ? 'task' : 'tasks'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted">No members yet.</p>
            )}
          </Panel>

          <Panel>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-primary uppercase">Latest meeting</p>
            {data.latestMeeting ? (
              <>
                <h3 className="mt-2 text-[15px] font-bold text-ink">{data.latestMeeting.title}</h3>
                <p className="mt-1 text-[12px] text-muted">
                  {formatDate(localDate(data.latestMeeting.startsAt))} · {data.latestMeeting.attendeeCount} attendees
                </p>
                <p className="mt-3 line-clamp-4 text-[13px] leading-relaxed text-body">
                  {data.latestMeeting.summary || 'No minutes written yet.'}
                </p>
                <Link to={`../minutes?meeting=${data.latestMeeting.id}`} className={cn(linkButton, 'mt-3')}>
                  Open meeting minutes
                </Link>
              </>
            ) : (
              <p className="mt-2 text-[13px] text-muted">No meetings yet.</p>
            )}
          </Panel>
        </div>
      </div>

      <Panel
        title="Upcoming deadlines"
        aside={
          <Link to="../tasks" className={linkButton}>
            Go to Tasks
          </Link>
        }
      >
        {data.upcomingDeadlines.length ? (
          <div className="relative -mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[560px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-line text-[11px] text-muted">
                  <th className="py-2 pr-3 font-semibold">Task</th>
                  <th className="py-2 pr-3 font-semibold">Owner</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {data.upcomingDeadlines.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-3 font-semibold text-ink">
                      <Link to={`../tasks?task=${t.id}`} className="hover:underline">
                        {t.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-3">
                      <UserChip user={t.assignee} />
                    </td>
                    <td className="py-3 pr-3">
                      <TaskStatusBadge status={t.status} />
                    </td>
                    <td className={cn('py-3 whitespace-nowrap', t.isOverdue ? 'font-semibold text-danger' : 'text-body')}>
                      {t.isOverdue ? `Overdue · ${formatDate(t.dueDate)}` : formatDate(t.dueDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No upcoming deadlines">Open tasks with a due date will be listed here.</EmptyState>
        )}
      </Panel>
    </div>
  );
}
