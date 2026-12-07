import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import Button, { buttonClass } from '../components/ui/Button';
import { ErrorState, Loading } from '../components/ui/States';
import { useAnswerInvitation } from '../features/invitations/hooks';
import ProjectFolder from '../features/projects/ProjectFolder';
import { api } from '../lib/api';
import { formatDate, localDate } from '../lib/dates';

/** หน้าที่เปิดจากลิงก์ในอีเมลเชิญ ให้ตอบรับหรือปฏิเสธคำเชิญ */
export default function InvitationPage() {
  const { token = '' } = useParams();
  const { accept, decline, pending } = useAnswerInvitation();
  const { data: inv, isLoading, error } = useQuery({
    queryKey: ['invitation-link', token],
    queryFn: () => api.lookupInvitation(token),
    retry: false,
  });

  return (
    <>
      <PageHeader title="Invitation" />
      {isLoading ? (
        <Loading />
      ) : error || !inv ? (
        <div className="max-w-xl">
          <ErrorState error={error} />
          <Link to="/" className={buttonClass({ variant: 'outline', size: 'sm', className: 'mt-4' })}>
            Go to Home
          </Link>
        </div>
      ) : (
        <section className="card flex max-w-2xl flex-col gap-6 p-7 sm:flex-row sm:items-center">
          <ProjectFolder label={inv.project?.shortName ?? '—'} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">You are invited to join</p>
            <h2 className="mt-0.5 text-2xl font-bold text-ink">{inv.project?.name ?? 'a project'}</h2>
            {inv.project?.client && <p className="text-base text-body">{inv.project.client}</p>}
            {inv.invitedBy && (
              <p className="mt-3 flex items-center gap-2 text-[13px] text-body">
                <Avatar user={inv.invitedBy} size="sm" /> Invited by <span className="font-semibold">{inv.invitedBy.displayName}</span>
              </p>
            )}

            {inv.state === 'pending' ? (
              <>
                <p className="mt-2 text-[12px] text-muted">This invitation expires on {formatDate(localDate(inv.expiresAt))}.</p>
                <div className="mt-5 flex gap-3">
                  <Button onClick={() => accept.mutate(inv.id)} disabled={pending}>
                    {accept.isPending ? 'Joining…' : 'Accept and join'}
                  </Button>
                  <Button variant="outline" onClick={() => decline.mutate(inv.id)} disabled={pending}>
                    Decline
                  </Button>
                </div>
              </>
            ) : (
              <div className="mt-5">
                <p className="text-[14px] font-medium text-body">
                  {inv.state === 'accepted' && 'You already joined this project.'}
                  {inv.state === 'declined' && 'You declined this invitation.'}
                  {inv.state === 'cancelled' && 'The project manager cancelled this invitation.'}
                  {inv.state === 'expired' && 'This invitation has expired. Ask the project manager to send a new one.'}
                </p>
                {inv.state === 'accepted' && inv.project && (
                  <Link to={`/projects/${inv.project.id}/dashboard`} className={buttonClass({ size: 'sm', className: 'mt-3' })}>
                    Open project
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
