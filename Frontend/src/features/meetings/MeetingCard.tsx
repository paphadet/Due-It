import { useNavigate } from 'react-router-dom';
import { AvatarStack } from '../../components/ui/Avatar';
import { buttonClass } from '../../components/ui/Button';
import Menu, { type MenuItem } from '../../components/ui/Menu';
import { EditIcon, NoteIcon, TrashIcon } from '../../components/icons';
import { cn } from '../../lib/cn';
import { formatDate, formatTimeRange, localDate } from '../../lib/dates';
import type { MeetingItem } from '../../types/api';

/** Upcoming meeting card (Figma: date and time left, details right). */
export default function MeetingCard({
  meeting,
  onEdit,
  onDelete,
}: {
  meeting: MeetingItem;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const navigate = useNavigate();
  const items: MenuItem[] = [
    {
      label: 'Open minutes',
      icon: <NoteIcon size={16} />,
      onSelect: () => navigate(`/projects/${meeting.projectId}/minutes?meeting=${meeting.id}`),
    },
    ...(meeting.canEdit
      ? [
          { label: 'Edit meeting', icon: <EditIcon size={16} />, onSelect: onEdit },
          { label: 'Delete meeting', icon: <TrashIcon size={16} />, danger: true, onSelect: onDelete },
        ]
      : []),
  ];

  return (
    <article className="relative flex flex-col gap-6 rounded-[24px] bg-surface px-6 py-6 sm:flex-row sm:px-11">
      <div className="sm:w-[270px] sm:shrink-0 sm:border-r sm:border-primary/40 sm:pr-6">
        <p className="text-[26px] font-bold text-primary sm:text-[28px]">{formatDate(localDate(meeting.startsAt))}</p>
        <p className="mt-1 text-xl font-semibold text-primary sm:text-2xl">{formatTimeRange(meeting.startsAt, meeting.endsAt)}</p>
        <div className="mt-3">
          {meeting.attendees.length ? (
            <AvatarStack users={meeting.attendees} max={5} />
          ) : (
            <span className="text-sm text-muted">No attendees</span>
          )}
        </div>
        {meeting.link ? (
          <a
            href={meeting.link}
            target="_blank"
            rel="noreferrer"
            className={buttonClass({ variant: 'outline', size: 'md', className: 'mt-4 h-11 min-w-[92px] text-lg font-normal' })}
          >
            Join
          </a>
        ) : (
          <span className={cn(buttonClass({ variant: 'outline', size: 'md', className: 'mt-4 h-11 min-w-[92px] text-lg font-normal' }), 'pointer-events-none opacity-50')}>
            No link
          </span>
        )}
      </div>

      <dl className="min-w-0 flex-1 space-y-2.5 text-lg text-body">
        <div className="flex gap-1.5">
          <dt className="shrink-0">Project :</dt>
          <dd className="truncate">{meeting.project?.shortName ?? '—'}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="shrink-0">Agenda :</dt>
          <dd className="min-w-0">{meeting.title}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="shrink-0">Location :</dt>
          <dd className="truncate">{meeting.location || '—'}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="shrink-0">LINK :</dt>
          <dd className="min-w-0 truncate">
            {meeting.link ? (
              <a href={meeting.link} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                {meeting.link}
              </a>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>

      <Menu items={items} label="Meeting actions" className="absolute top-4 right-4" />
    </article>
  );
}
