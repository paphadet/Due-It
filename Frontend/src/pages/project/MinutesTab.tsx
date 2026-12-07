// แท็บ Meeting Minutes: รายการประชุมของโปรเจกต์ (ซ้าย) และรายละเอียดของประชุมที่เลือก (ขวา)
// ไม่มีปุ่มสร้างใหม่ในแท็บนี้: ประชุมที่สร้างจากหน้า Meeting จะขึ้นในรายการเอง แล้วเขียนบันทึกผ่านปุ่ม Edit
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, Loading } from '../../components/ui/States';
import { buttonClass } from '../../components/ui/Button';
import MinutesDetail from '../../features/meetings/MinutesDetail';
import { useProjectOutlet } from '../../features/projects/hooks';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDate, localDate } from '../../lib/dates';
import { keys } from '../../lib/queryClient';

export default function MinutesTab() {
  const { project, isPm } = useProjectOutlet();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.projectMeetings(project.id),
    queryFn: () => api.projectMeetings(project.id),
  });

  const meetings = [...(data ?? [])].sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const requested = params.get('meeting');
  const selectedId = meetings.some((m) => m.id === requested) ? requested : (meetings[0]?.id ?? null);

  const select = (id: string) =>
    setParams(
      (p) => {
        p.set('meeting', id);
        return p;
      },
      { replace: true },
    );

  if (isLoading) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!meetings.length)
    return (
      <EmptyState
        title="No meetings yet"
        action={
          <Link to="/meetings" className={buttonClass({ variant: 'outline', size: 'sm' })}>
            Go to Meetings
          </Link>
        }
      >
        Meetings scheduled for this project show up here, so you can write their minutes.
      </EmptyState>
    );

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      <ul className="space-y-2.5" aria-label="Meetings">
        {meetings.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => select(m.id)}
              aria-current={m.id === selectedId}
              className={cn(
                'w-full rounded-xl border px-3 py-3 text-left transition-colors',
                m.id === selectedId ? 'border-primary-200 bg-primary-100' : 'border-line bg-white hover:bg-surface',
              )}
            >
              <p className="text-[13px] font-semibold text-ink">{m.title}</p>
              <p className="mt-0.5 text-[11px] text-muted">
                {formatDate(localDate(m.startsAt))} · {m.attendees.length} attendees · {m.actionItemCount} action items
              </p>
            </button>
          </li>
        ))}
      </ul>

      {selectedId && <MinutesDetail key={selectedId} project={project} isPm={isPm} meetingId={selectedId} />}
    </div>
  );
}
