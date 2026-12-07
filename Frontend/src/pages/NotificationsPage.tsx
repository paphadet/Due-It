// หน้า Notifications: รายการแจ้งเตือน กรองเฉพาะที่ยังไม่อ่าน และตอบคำเชิญได้จากหน้านี้
import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import { Chip } from '../components/ui/Card';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import { AlertIcon, CheckIcon, ClockIcon, FlagIcon, MailIcon, MeetingIcon, TaskIcon, UsersIcon } from '../components/icons';
import { useAnswerInvitation } from '../features/invitations/hooks';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { localDate, timeAgo, todayISO } from '../lib/dates';
import { toast } from '../lib/feedback';
import { keys, queryClient } from '../lib/queryClient';
import type { AppNotification, InvitationState, NotificationType } from '../types/api';

// ไอคอนของแจ้งเตือนแต่ละประเภท
const TYPE_ICON: Record<NotificationType, { icon: ReactNode; className: string }> = {
  project_invited: { icon: <MailIcon size={18} />, className: 'bg-primary-100 text-primary' },
  invitation_accepted: { icon: <UsersIcon size={18} />, className: 'bg-done-bg text-done' },
  task_assigned: { icon: <TaskIcon size={18} />, className: 'bg-progress-bg text-progress' },
  task_status_changed: { icon: <CheckIcon size={18} />, className: 'bg-done-bg text-done' },
  task_due_soon: { icon: <ClockIcon size={18} />, className: 'bg-review-bg text-[#8a6418]' },
  task_overdue: { icon: <AlertIcon size={18} />, className: 'bg-blocked-bg text-blocked' },
  meeting_invited: { icon: <MeetingIcon size={18} />, className: 'bg-primary-100 text-navy' },
  milestone_status_changed: { icon: <FlagIcon size={18} />, className: 'bg-review-bg text-[#8a6418]' },
};

// ข้อความที่แสดงเมื่อคำเชิญถูกตอบหรือหมดอายุไปแล้ว
const INVITATION_STATE: Record<Exclude<InvitationState, 'pending'>, string> = {
  accepted: 'You accepted this invitation.',
  declined: 'You declined this invitation.',
  cancelled: 'The project manager cancelled this invitation.',
  expired: 'This invitation has expired.',
};

/** คลิกแจ้งเตือนแล้วจะพาไปหน้าไหน */
function targetOf(n: AppNotification): string | null {
  if (!n.project) return null;
  const base = `/projects/${n.project.id}`;
  switch (n.type) {
    case 'task_assigned':
    case 'task_status_changed':
    case 'task_due_soon':
    case 'task_overdue':
      return n.taskId ? `${base}/tasks?task=${n.taskId}` : `${base}/tasks`;
    case 'meeting_invited':
      return n.meetingId ? `${base}/minutes?meeting=${n.meetingId}` : `${base}/minutes`;
    case 'milestone_status_changed':
      return `${base}/milestones`;
    case 'invitation_accepted':
      return `${base}/dashboard`;
    case 'project_invited':
      return n.invitation?.state === 'accepted' ? `${base}/dashboard` : null;
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { accept, decline, pending } = useAnswerInvitation();

  const query = useInfiniteQuery({
    queryKey: keys.notifications(unreadOnly),
    queryFn: ({ pageParam }) => api.notifications({ unreadOnly: unreadOnly || undefined, before: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });

  const markRead = useMutation({ mutationFn: api.markRead, onSuccess: refresh });
  const markAll = useMutation({
    mutationFn: api.markAllRead,
    onSuccess: () => {
      toast.success('All notifications marked as read.');
      return refresh();
    },
    onError: toast.error,
  });

  function open(n: AppNotification) {
    if (!n.readAt) markRead.mutate(n.id);
    const to = targetOf(n);
    if (to) navigate(to);
  }

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const today = todayISO();
  const groups = [
    { label: 'Today', items: items.filter((n) => localDate(n.createdAt) === today) },
    { label: 'Earlier', items: items.filter((n) => localDate(n.createdAt) !== today) },
  ].filter((g) => g.items.length);

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <Button variant="outline" onClick={() => markAll.mutate()} disabled={markAll.isPending || !items.some((n) => !n.readAt)}>
            <CheckIcon size={18} /> Mark all as read
          </Button>
        }
      />

      <div className="-mx-1 mb-6 flex gap-4 overflow-x-auto px-1 pb-1" role="group" aria-label="Show">
        <Chip active={!unreadOnly} onClick={() => setUnreadOnly(false)}>
          All
        </Chip>
        <Chip active={unreadOnly} onClick={() => setUnreadOnly(true)}>
          Unread
        </Chip>
      </div>

      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !items.length ? (
        <EmptyState title={unreadOnly ? "You're all caught up" : 'No notifications yet'}>
          Team invitations, task assignments, meeting invites and deadline reminders show up here.
        </EmptyState>
      ) : (
        <div className="max-w-[880px] space-y-8">
          {groups.map((group) => (
            <section key={group.label}>
              <h2 className="mb-3 text-[13px] font-bold tracking-[0.06em] text-muted uppercase">{group.label}</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                {group.items.map((n) => {
                  const icon = TYPE_ICON[n.type];
                  const to = targetOf(n);
                  const invitation = n.type === 'project_invited' ? n.invitation : null;
                  return (
                    <li key={n.id} className={cn('relative flex gap-3.5 px-4 py-4 sm:px-5', !n.readAt && 'bg-primary-50/70')}>
                      <span className="relative shrink-0">
                        {n.actor ? (
                          <Avatar user={n.actor} size="md" className="size-10 text-[13px]" />
                        ) : (
                          <span className={cn('flex size-10 items-center justify-center rounded-full', icon.className)}>{icon.icon}</span>
                        )}
                        {n.actor && (
                          <span className={cn('absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full ring-2 ring-white [&_svg]:size-3', icon.className)}>
                            {icon.icon}
                          </span>
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => open(n)}
                          disabled={!to && Boolean(n.readAt)}
                          className={cn('block w-full text-left', to ? 'cursor-pointer' : 'cursor-default')}
                        >
                          <p className={cn('text-[14px] leading-snug', n.readAt ? 'text-body' : 'font-semibold text-ink')}>{n.message}</p>
                          <p className="mt-1 text-[12px] text-muted">
                            {n.project && <span className="font-semibold text-navy">{n.project.shortName}</span>}
                            {n.project && ' · '}
                            {timeAgo(n.createdAt)}
                          </p>
                        </button>

                        {invitation &&
                          (invitation.state === 'pending' ? (
                            <div className="mt-3 flex gap-2">
                              <Button size="sm" onClick={() => accept.mutate(invitation.id)} disabled={pending}>
                                Accept
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => decline.mutate(invitation.id)} disabled={pending}>
                                Decline
                              </Button>
                            </div>
                          ) : (
                            <p className="mt-2 text-[12px] font-medium text-muted">{INVITATION_STATE[invitation.state]}</p>
                          ))}
                      </div>

                      {!n.readAt && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {query.hasNextPage && (
            <div className="text-center">
              <Button variant="subtle" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
                {query.isFetchingNextPage ? 'Loading…' : 'Load older notifications'}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
