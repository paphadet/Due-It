// แท็บ Meeting Minutes: รายการประชุมของโปรเจกต์ (ซ้าย) และรายละเอียดของประชุมที่เลือก (ขวา)
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorState, Loading } from '../../components/ui/States';
import MeetingFormModal from '../../features/meetings/MeetingFormModal';
import MinutesDetail from '../../features/meetings/MinutesDetail';
import { useProjectOutlet } from '../../features/projects/hooks';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDate, localDate } from '../../lib/dates';
import { keys } from '../../lib/queryClient';

export default function MinutesTab() {
  const { project, isPm, actionSlot } = useProjectOutlet();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.projectMeetings(project.id),
    queryFn: () => api.projectMeetings(project.id),
  });

  const meetings = [...(data ?? [])].sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const requested = params.get('meeting');
  const selectedId = meetings.some((m) => m.id === requested) ? requested : (meetings[0]?.id ?? null);

  const select = (id: string | null) =>
    setParams(
      (p) => {
        if (id) p.set('meeting', id);
        else p.delete('meeting');
        return p;
      },
      { replace: true },
    );

  const newButton = (
    <Button size="lg" className="text-xl" onClick={() => setCreating(true)}>
      + New Meeting Minutes
    </Button>
  );

  return (
    <>
      {actionSlot && createPortal(newButton, actionSlot)}

      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !meetings.length ? (
        <EmptyState title="No meetings yet" action={<Button onClick={() => setCreating(true)}>+ New meeting minutes</Button>}>
          Schedule a meeting or write minutes for one that already happened.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
          <div className="space-y-2.5">
            <Button variant="navy" size="sm" className="w-full" onClick={() => setCreating(true)}>
              + New meeting minutes
            </Button>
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
          </div>

          {selectedId && <MinutesDetail key={selectedId} project={project} isPm={isPm} meetingId={selectedId} onDeleted={() => select(null)} />}
        </div>
      )}

      <MeetingFormModal open={creating} onClose={() => setCreating(false)} projectId={project.id} withMinutes onSaved={(m) => select(m.id)} />
    </>
  );
}
