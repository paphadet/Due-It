import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { UserChip } from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import Menu from '../../components/ui/Menu';
import { ErrorState, Loading } from '../../components/ui/States';
import { CheckIcon, EditIcon, LinkIcon, TrashIcon } from '../../components/icons';
import { api } from '../../lib/api';
import { formatDate, formatShortDate, formatTimeRange, localDate } from '../../lib/dates';
import { confirm, errorMessage, toast } from '../../lib/feedback';
import { invalidateProject, keys, queryClient } from '../../lib/queryClient';
import type { ActionItem, Meeting, ProjectSummary } from '../../types/api';
import MeetingFormModal from './MeetingFormModal';

interface MinutesDetailProps {
  project: ProjectSummary;
  isPm: boolean;
  meetingId: string;
  onDeleted: () => void;
}

/** ฝั่งขวาของแท็บ Meeting Minutes: รายละเอียดประชุม สรุป ข้อตัดสินใจ และ action item */
export default function MinutesDetail({ project, isPm, meetingId, onDeleted }: MinutesDetailProps) {
  const key = keys.meeting(project.id, meetingId);
  const { data: meeting, isLoading, error, refetch } = useQuery({ queryKey: key, queryFn: () => api.meeting(project.id, meetingId) });
  const [editing, setEditing] = useState(false);

  const setMeeting = (m: Meeting) => queryClient.setQueryData(key, m);

  const remove = useMutation({
    mutationFn: () => api.deleteMeeting(project.id, meetingId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: key });
      await invalidateProject(project.id);
      toast.success('Meeting deleted.');
      onDeleted();
    },
    onError: toast.error,
  });

  if (isLoading) return <Loading />;
  if (error || !meeting) return <ErrorState error={error} onRetry={refetch} />;

  const canEdit = meeting.canEdit;

  return (
    <article className="card px-6 py-6">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-ink">{meeting.title}</h2>
          <p className="mt-1 text-[12px] text-muted">
            {formatDate(localDate(meeting.startsAt))} · {formatTimeRange(meeting.startsAt, meeting.endsAt)} · {meeting.attendees.length} attendees
            {meeting.location && ` · ${meeting.location}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {meeting.link && (
            <a href={meeting.link} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
              <LinkIcon size={14} /> Join
            </a>
          )}
          {canEdit && (
            <Menu
              label="Meeting actions"
              items={[
                { label: 'Edit minutes', icon: <EditIcon size={16} />, onSelect: () => setEditing(true) },
                {
                  label: 'Delete meeting',
                  icon: <TrashIcon size={16} />,
                  danger: true,
                  onSelect: async () => {
                    const ok = await confirm({
                      title: `Delete "${meeting.title}"?`,
                      message: 'The minutes and action items will be deleted. Tasks already sent stay in the project.',
                      confirmLabel: 'Delete',
                      danger: true,
                    });
                    if (ok) remove.mutate();
                  },
                },
              ]}
            />
          )}
        </div>
      </header>

      {meeting.attendees.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {meeting.attendees.map((a) => (
            <li key={a.id}>
              <UserChip user={a} pill />
            </li>
          ))}
        </ul>
      )}

      <section className="mt-6">
        <h3 className="text-[13px] font-bold text-navy">Meeting summary</h3>
        {meeting.summary ? (
          <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-line text-ink">{meeting.summary}</p>
        ) : (
          <p className="mt-2 text-[13px] text-muted">
            No summary yet.{' '}
            {canEdit && (
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setEditing(true)}>
                Write the minutes
              </button>
            )}
          </p>
        )}
      </section>

      <section className="mt-6">
        <h3 className="text-[13px] font-bold text-navy">Decisions</h3>
        {meeting.decisions.length ? (
          <ol className="mt-2 space-y-2">
            {meeting.decisions.map((d, i) => (
              <li key={i} className="flex items-start gap-3 text-[14px] text-ink">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-100 text-[11px] font-bold text-navy">
                  {i + 1}
                </span>
                <span className="pt-0.5">{d}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-[13px] text-muted">No decisions recorded.</p>
        )}
      </section>

      <section className="mt-6">
        <h3 className="text-[13px] font-bold text-navy">Action Items</h3>
        {meeting.actionItems.length ? (
          <ul className="mt-2 space-y-2">
            {meeting.actionItems.map((item) => (
              <ActionItemRow key={item.id} item={item} meeting={meeting} project={project} isPm={isPm} canEdit={canEdit} onChange={setMeeting} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] text-muted">No action items yet.</p>
        )}
        {canEdit && <AddActionItem meeting={meeting} project={project} onAdded={setMeeting} />}
      </section>

      <MeetingFormModal open={editing} onClose={() => setEditing(false)} meeting={meeting} withMinutes onSaved={setMeeting} />
    </article>
  );
}

// action item หนึ่งแถว (ส่งเป็น task หรือลบได้)
function ActionItemRow({
  item,
  meeting,
  project,
  isPm,
  canEdit,
  onChange,
}: {
  item: ActionItem;
  meeting: Meeting;
  project: ProjectSummary;
  isPm: boolean;
  canEdit: boolean;
  onChange: (m: Meeting) => void;
}) {
  const send = useMutation({
    mutationFn: () => api.sendActionItemToTask(project.id, meeting.id, item.id),
    onSuccess: async ({ meeting: updated, task }) => {
      onChange(updated);
      await invalidateProject(project.id);
      toast.success(task.assignee ? `Task created and assigned to ${task.assignee.displayName}.` : 'Task created.');
    },
    onError: toast.error,
  });

  const remove = useMutation({
    mutationFn: () => api.deleteActionItem(project.id, meeting.id, item.id),
    onSuccess: (updated) => {
      onChange(updated);
      return invalidateProject(project.id);
    },
    onError: toast.error,
  });

  return (
    <li className="grid grid-cols-1 items-center gap-3 rounded-xl border border-line px-4 py-3 sm:grid-cols-[minmax(0,1fr)_150px_64px_auto]">
      <p className="text-[13px] font-semibold text-ink">{item.description}</p>
      <UserChip user={item.owner} />
      <span className="text-[12px] text-muted">{item.dueDate ? formatShortDate(item.dueDate) : '—'}</span>
      <div className="flex items-center justify-end gap-1">
        {item.taskId ? (
          <Link
            to={`../tasks?task=${item.taskId}`}
            className="flex h-9 min-w-[120px] items-center justify-center gap-1 rounded-md bg-done-bg px-3 text-[12px] font-semibold text-done hover:underline"
          >
            <CheckIcon size={14} /> Sent · View task
          </Link>
        ) : isPm ? (
          <Button size="sm" variant="subtle" className="min-w-[120px] font-medium text-ink" onClick={() => send.mutate()} disabled={send.isPending}>
            {send.isPending ? 'Sending…' : 'Send as task'}
          </Button>
        ) : null}
        {canEdit && !item.taskId && (
          <button
            type="button"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
            className="rounded-md p-1.5 text-muted hover:bg-danger/5 hover:text-danger"
            aria-label={`Delete action item ${item.description}`}
          >
            <TrashIcon size={15} />
          </button>
        )}
      </div>
    </li>
  );
}

// ฟอร์มเพิ่ม action item
function AddActionItem({ meeting, project, onAdded }: { meeting: Meeting; project: ProjectSummary; onAdded: (m: Meeting) => void }) {
  const [description, setDescription] = useState('');
  const [ownerId, setOwnerId] = useState(meeting.attendees[0]?.id ?? '');
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [error, setError] = useState('');

  const add = useMutation({
    mutationFn: () => api.addActionItem(project.id, meeting.id, { description: description.trim(), ownerId: ownerId || null, dueDate }),
    onSuccess: (updated) => {
      onAdded(updated);
      setDescription('');
      setDueDate(null);
      return invalidateProject(project.id);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!description.trim()) return setError('Please describe the action item.');
    setError('');
    add.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_150px_auto]">
        <input
          className="input-sm h-10"
          placeholder="Add a new action item"
          value={description}
          maxLength={300}
          onChange={(e) => setDescription(e.target.value)}
          aria-label="Action item"
        />
        <select className="input-sm h-10" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label="Owner">
          <option value="">No owner</option>
          {project.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName}
            </option>
          ))}
        </select>
        <DateField className="input-sm h-10" value={dueDate} onChange={setDueDate} optional placeholder="Due date" aria-label="Due date" />
        <Button type="submit" variant="navy" size="sm" className="h-10" disabled={add.isPending}>
          Add
        </Button>
      </div>
      {error && (
        <p className="mt-1.5 text-[13px] text-danger" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
