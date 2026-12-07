// หน้า Meeting: ประชุมจากทุกโปรเจกต์ สลับดูที่กำลังจะถึง / ที่ผ่านไปแล้ว และสร้างประชุมใหม่
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/ui/Button';
import { Chip } from '../components/ui/Card';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import MeetingCard from '../features/meetings/MeetingCard';
import MeetingFormModal from '../features/meetings/MeetingFormModal';
import { api } from '../lib/api';
import { confirm, toast } from '../lib/feedback';
import { invalidateProject, keys, queryClient } from '../lib/queryClient';
import type { Meeting, MeetingItem } from '../types/api';

export default function MeetingsPage() {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: keys.meetings(scope), queryFn: () => api.meetings(scope) });

  const remove = useMutation({
    mutationFn: (m: MeetingItem) => api.deleteMeeting(m.projectId, m.id),
    onSuccess: (_d, m) => {
      toast.success('Meeting deleted.');
      return invalidateProject(m.projectId);
    },
    onError: toast.error,
  });

  async function openEditor(m: MeetingItem) {
    try {
      const full = await queryClient.fetchQuery({ queryKey: keys.meeting(m.projectId, m.id), queryFn: () => api.meeting(m.projectId, m.id) });
      setEditing(full);
    } catch (err) {
      toast.error(err);
    }
  }

  async function handleDelete(m: MeetingItem) {
    const ok = await confirm({
      title: `Delete "${m.title}"?`,
      message: 'Attendees will no longer see it, and its minutes will be deleted.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) remove.mutate(m);
  }

  return (
    <>
      <PageHeader
        title="Meeting"
        subtitle={scope === 'upcoming' ? 'Upcoming Meeting' : 'Past Meeting'}
        actions={
          <Button size="lg" className="text-xl" onClick={() => setCreating(true)}>
            + New Meeting
          </Button>
        }
      />

      <div className="-mx-1 mb-6 flex gap-4 overflow-x-auto px-1 pb-1" role="group" aria-label="Which meetings">
        <Chip active={scope === 'upcoming'} onClick={() => setScope('upcoming')}>
          Upcoming
        </Chip>
        <Chip active={scope === 'past'} onClick={() => setScope('past')}>
          Past
        </Chip>
      </div>

      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length ? (
        <EmptyState
          title={scope === 'upcoming' ? 'No upcoming meetings' : 'No past meetings'}
          action={scope === 'upcoming' ? <Button onClick={() => setCreating(true)}>+ New Meeting</Button> : undefined}
        >
          Meetings from all of your projects appear here.
        </EmptyState>
      ) : (
        <div className="space-y-9">
          {data.map((m) => (
            <MeetingCard key={m.id} meeting={m} onEdit={() => openEditor(m)} onDelete={() => handleDelete(m)} />
          ))}
        </div>
      )}

      <MeetingFormModal open={creating} onClose={() => setCreating(false)} />
      <MeetingFormModal open={Boolean(editing)} onClose={() => setEditing(null)} meeting={editing} />
    </>
  );
}
