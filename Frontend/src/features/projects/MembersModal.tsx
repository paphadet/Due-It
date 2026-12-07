import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Loading } from '../../components/ui/States';
import { api } from '../../lib/api';
import { formatDate, localDate, timeAgo } from '../../lib/dates';
import { confirm, toast } from '../../lib/feedback';
import { invalidateProject, keys, queryClient } from '../../lib/queryClient';
import type { Member, ProjectRole, ProjectSummary } from '../../types/api';
import { useUser } from '../auth/AuthContext';
import { useMembers } from './hooks';
import InvitePicker, { describeInviteResult } from './InvitePicker';

/** modal ทีม: รายชื่อสมาชิก บทบาท คำเชิญที่รอตอบ และเชิญคนเพิ่ม */
export default function MembersModal({
  open,
  onClose,
  project,
  isPm,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectSummary;
  isPm: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Team" description={project.name} size="lg">
      {open && <MembersBody project={project} isPm={isPm} onClose={onClose} />}
    </Modal>
  );
}

function MembersBody({ project, isPm, onClose }: { project: ProjectSummary; isPm: boolean; onClose: () => void }) {
  const me = useUser();
  const navigate = useNavigate();
  const members = useMembers(project.id);
  const invitations = useQuery({
    queryKey: keys.projectInvitations(project.id),
    queryFn: () => api.projectInvitations(project.id),
    enabled: isPm,
  });
  const [userIds, setUserIds] = useState<string[]>([]);
  const [emails, setEmails] = useState<string[]>([]);

  const refresh = () =>
    Promise.all([invalidateProject(project.id), queryClient.invalidateQueries({ queryKey: keys.collaborators })]);

  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: ProjectRole }) => api.setMemberRole(project.id, userId, role),
    onSuccess: refresh,
    onError: toast.error,
  });

  const remove = useMutation({
    mutationFn: (userId: string) => api.removeMember(project.id, userId),
    onError: toast.error,
  });

  const invite = useMutation({
    mutationFn: () => api.invite(project.id, { userIds, emails }),
    onSuccess: async (result) => {
      const { message, errors } = describeInviteResult(result);
      if (message) toast.success(message);
      errors.forEach((msg) => toast.error(msg));
      setUserIds([]);
      setEmails([]);
      await queryClient.invalidateQueries({ queryKey: keys.projectInvitations(project.id) });
    },
    onError: toast.error,
  });

  const resend = useMutation({
    mutationFn: (invitationId: string) => api.resendInvitation(project.id, invitationId),
    onSuccess: ({ emailed }) => {
      toast.success(emailed ? 'Invitation sent again.' : 'Invitation renewed. Email is not configured, so the link was logged on the server.');
      queryClient.invalidateQueries({ queryKey: keys.projectInvitations(project.id) });
    },
    onError: toast.error,
  });

  const cancel = useMutation({
    mutationFn: (invitationId: string) => api.cancelInvitation(project.id, invitationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.projectInvitations(project.id) }),
    onError: toast.error,
  });

  async function handleRemove(member: Member) {
    const self = member.id === me.id;
    const ok = await confirm({
      title: self ? 'Leave this project?' : `Remove ${member.displayName}?`,
      message: self
        ? 'You will lose access to this project. Your open tasks will become unassigned.'
        : `${member.displayName} will lose access to ${project.name}. Their open tasks will become unassigned.`,
      confirmLabel: self ? 'Leave project' : 'Remove',
      danger: true,
    });
    if (!ok) return;
    await remove.mutateAsync(member.id);
    if (self) {
      onClose();
      toast.success(`You left ${project.name}.`);
      await queryClient.invalidateQueries({ queryKey: keys.projects });
      navigate('/projects', { replace: true });
    } else {
      toast.success(`${member.displayName} was removed.`);
      await refresh();
    }
  }

  if (members.isLoading) return <Loading />;
  const list = members.data ?? [];
  const pending = invitations.data ?? [];
  const exclude = new Set([...list.map((m) => m.id), ...pending.flatMap((i) => (i.user ? [i.user.id] : []))]);

  return (
    <div className="space-y-6">
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {list.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Avatar user={m} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-ink">
                {m.displayName} {m.id === me.id && <span className="font-normal text-muted">(you)</span>}
              </p>
              <p className="truncate text-[13px] text-muted">{m.jobTitle || `@${m.username}`}</p>
            </div>
            {isPm ? (
              <select
                className="input-sm w-auto"
                value={m.role}
                onChange={(e) => setRole.mutate({ userId: m.id, role: e.target.value as ProjectRole })}
                aria-label={`Role of ${m.displayName}`}
                disabled={setRole.isPending}
              >
                <option value="pm">Project Manager</option>
                <option value="member">Member</option>
              </select>
            ) : (
              <Badge className={m.role === 'pm' ? 'bg-primary-100 text-primary' : 'bg-idle-bg text-idle'}>
                {m.role === 'pm' ? 'Project Manager' : 'Member'}
              </Badge>
            )}
            {(isPm || m.id === me.id) && (
              <Button size="sm" variant="danger" onClick={() => handleRemove(m)} disabled={remove.isPending}>
                {m.id === me.id ? 'Leave' : 'Remove'}
              </Button>
            )}
          </li>
        ))}
      </ul>

      {isPm && (
        <>
          {pending.length > 0 && (
            <section>
              <h3 className="mb-2 text-[13px] font-bold text-ink">Pending invitations</h3>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {pending.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    {inv.user ? <Avatar user={inv.user} size="md" /> : <span className="size-[34px] rounded-full bg-idle-bg" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-ink">{inv.user?.displayName ?? inv.email}</p>
                      <p className="truncate text-[12px] text-muted">
                        {inv.email} · invited {timeAgo(inv.createdAt)}
                        {inv.state === 'expired' ? ' · expired' : ` · expires ${formatDate(localDate(inv.expiresAt))}`}
                      </p>
                    </div>
                    <Badge className={inv.state === 'expired' ? 'bg-blocked-bg text-blocked' : 'bg-review-bg text-[#8a6418]'}>
                      {inv.state === 'expired' ? 'Expired' : 'Pending'}
                    </Badge>
                    <Button size="sm" variant="subtle" onClick={() => resend.mutate(inv.id)} disabled={resend.isPending}>
                      Resend
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => cancel.mutate(inv.id)} disabled={cancel.isPending}>
                      Cancel
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <InvitePicker
              legend="Invite more people"
              userIds={userIds}
              onUserIdsChange={setUserIds}
              emails={emails}
              onEmailsChange={setEmails}
              excludeIds={exclude}
            />
            <Button
              className="mt-4"
              onClick={() => invite.mutate()}
              disabled={invite.isPending || (!userIds.length && !emails.length)}
            >
              {invite.isPending ? 'Sending…' : 'Send invitations'}
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
