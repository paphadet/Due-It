import { useMutation } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserChip } from '../../components/ui/Avatar';
import { MilestoneStatusBadge, TaskStatusBadge } from '../../components/ui/Badge';
import { Panel } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/States';
import { ChevronIcon, EditIcon, TrashIcon } from '../../components/icons';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDate, formatShortDate, localDate } from '../../lib/dates';
import { confirm, toast } from '../../lib/feedback';
import { MILESTONE_STATUS, MILESTONE_STATUS_ORDER } from '../../lib/labels';
import { invalidateProject } from '../../lib/queryClient';
import type { Milestone, MilestoneStatus, ProjectSummary } from '../../types/api';
import { useUser } from '../auth/AuthContext';
import { MilestoneEditModal, StatusUpdateModal } from './MilestoneModals';

/** "Milestone table": expandable rows with the tasks inside each milestone. */
export default function MilestoneTable({ project, isPm, milestones }: { project: ProjectSummary; isPm: boolean; milestones: Milestone[] }) {
  const me = useUser();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [statusChange, setStatusChange] = useState<{ milestone: Milestone; status: MilestoneStatus } | null>(null);
  const [editing, setEditing] = useState<Milestone | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteMilestone(project.id, id),
    onSuccess: async () => {
      await invalidateProject(project.id);
      toast.success('Milestone deleted.');
    },
    onError: toast.error,
  });

  async function handleDelete(m: Milestone) {
    const ok = await confirm({
      title: `Delete "${m.name}"?`,
      message: m.taskTotal ? `Its ${m.taskTotal} task(s) stay in the project without a milestone.` : undefined,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) remove.mutate(m.id);
  }

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const columns = isPm ? 9 : 8;

  return (
    <Panel
      title="Milestone table"
      aside={
        <>
          Viewing as <span className="font-semibold text-ink">{me.displayName}</span> ·{' '}
          {isPm ? 'As project manager you can edit every milestone' : 'You can only change the status of milestones you own'}
        </>
      }
      flush
    >
      {milestones.length ? (
        <div className="relative overflow-x-auto border-t border-line">
          <table className="w-full min-w-[900px] text-left text-[12px]">
            <thead className="bg-primary-100 text-[11px] whitespace-nowrap text-ink">
              <tr>
                <th className="w-14 py-2.5 pl-5 font-semibold">#</th>
                <th className="py-2.5 pr-3 font-semibold">Milestone</th>
                <th className="py-2.5 pr-3 font-semibold">Owner</th>
                <th className="py-2.5 pr-3 font-semibold">Start date</th>
                <th className="py-2.5 pr-3 font-semibold">End date</th>
                <th className="py-2.5 pr-3 font-semibold">Duration</th>
                <th className="py-2.5 pr-3 font-semibold">Current status</th>
                <th className="py-2.5 pr-3 font-semibold">Tasks done</th>
                {isPm && (
                  <th className="py-2.5 pr-5 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {milestones.map((m, i) => {
                const canChangeStatus = isPm || m.owner?.id === me.id;
                const open = expanded.has(m.id);
                return (
                  <Fragment key={m.id}>
                    <tr className={cn('border-b border-line', canChangeStatus && !isPm && 'bg-primary-50/60')}>
                      <td className="py-3 pl-3 align-middle">
                        <button
                          type="button"
                          onClick={() => toggle(m.id)}
                          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-ink hover:bg-surface"
                          aria-expanded={open}
                          aria-label={`${open ? 'Hide' : 'Show'} tasks in ${m.name}`}
                        >
                          <ChevronIcon dir={open ? 'down' : 'right'} size={14} className="text-muted" />
                          {i + 1}
                        </button>
                      </td>
                      <td className="max-w-[240px] py-3 pr-3">
                        <p className="font-semibold text-ink">{m.name}</p>
                        {m.statusNote && <p className="mt-0.5 text-[11px] text-muted">“{m.statusNote}”</p>}
                      </td>
                      <td className="py-3 pr-3">
                        <UserChip user={m.owner} />
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-body">{formatDate(m.startDate)}</td>
                      <td className="py-3 pr-3 whitespace-nowrap text-body">{formatDate(m.endDate)}</td>
                      <td className="py-3 pr-3 whitespace-nowrap text-body">{m.durationDays} days</td>
                      <td className="py-3 pr-3">
                        {canChangeStatus ? (
                          <select
                            className={cn(
                              'h-7 rounded-md border border-current/30 px-2 text-[11px] font-semibold outline-none focus:ring-2 focus:ring-primary/20',
                              MILESTONE_STATUS[m.status].badge,
                            )}
                            value={m.status}
                            onChange={(e) => setStatusChange({ milestone: m, status: e.target.value as MilestoneStatus })}
                            aria-label={`Status of ${m.name}`}
                          >
                            {MILESTONE_STATUS_ORDER.map((s) => (
                              <option key={s} value={s}>
                                {MILESTONE_STATUS[s].label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <MilestoneStatusBadge status={m.status} />
                        )}
                        <p className="mt-1 text-[10.5px] whitespace-nowrap text-muted">
                          {m.statusUpdatedAt && m.statusUpdatedBy
                            ? `Updated by ${m.statusUpdatedBy.displayName} · ${formatShortDate(localDate(m.statusUpdatedAt))}`
                            : 'Not updated by the owner yet'}
                        </p>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-body">{m.taskTotal ? `${m.taskDone}/${m.taskTotal} tasks` : '-'}</td>
                      {isPm && (
                        <td className="py-3 pr-5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditing(m)}
                              className="rounded-md border border-line p-1.5 text-navy hover:bg-surface"
                              aria-label={`Edit ${m.name}`}
                            >
                              <EditIcon size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m)}
                              className="rounded-md p-1.5 text-muted hover:bg-danger/5 hover:text-danger"
                              aria-label={`Delete ${m.name}`}
                            >
                              <TrashIcon size={15} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                    {open && (
                      <tr className="border-b border-line bg-surface/70">
                        <td colSpan={columns} className="px-5 py-3">
                          {m.tasks?.length ? (
                            <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                              {m.tasks.map((t) => (
                                <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_150px_100px_110px] items-center gap-3 px-4 py-2">
                                  <Link to={`../tasks?task=${t.id}`} className="truncate font-medium text-ink hover:underline">
                                    {t.title}
                                  </Link>
                                  <UserChip user={t.assignee} />
                                  <span>
                                    <TaskStatusBadge status={t.status} />
                                  </span>
                                  <span className={cn('text-right', t.isOverdue ? 'font-semibold text-danger' : 'text-muted')}>
                                    {t.dueDate ? `Due ${formatShortDate(t.dueDate)}` : 'No due date'}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-[12px] text-muted">No tasks in this milestone yet.</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 pb-5">
          <EmptyState title="No milestones yet">
            {isPm ? 'Add the first milestone with the form above.' : 'The project manager has not planned any milestones yet.'}
          </EmptyState>
        </div>
      )}

      <StatusUpdateModal
        projectId={project.id}
        milestone={statusChange?.milestone ?? null}
        status={statusChange?.status ?? null}
        onClose={() => setStatusChange(null)}
      />
      <MilestoneEditModal projectId={project.id} milestone={editing} members={project.members} onClose={() => setEditing(null)} />
    </Panel>
  );
}
