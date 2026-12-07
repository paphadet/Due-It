import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import Modal, { ModalActions } from '../../components/ui/Modal';
import { api } from '../../lib/api';
import { errorMessage, toast } from '../../lib/feedback';
import { MILESTONE_STATUS, MILESTONE_STATUS_ORDER } from '../../lib/labels';
import { invalidateProject } from '../../lib/queryClient';
import type { Member, Milestone, MilestoneStatus } from '../../types/api';

/** เจ้าของ milestone (หรือ PM) เลือกสถานะใหม่ และเขียนโน้ตสั้นๆ ได้ เช่น "Waiting for sensor parts" */
export function StatusUpdateModal({
  projectId,
  milestone,
  status,
  onClose,
}: {
  projectId: string;
  milestone: Milestone | null;
  status: MilestoneStatus | null;
  onClose: () => void;
}) {
  const open = Boolean(milestone && status);
  return (
    <Modal open={open} onClose={onClose} title="Update status" description={milestone?.name} size="sm">
      {open && milestone && status && <StatusForm projectId={projectId} milestone={milestone} initial={status} onDone={onClose} />}
    </Modal>
  );
}

// ฟอร์มด้านใน modal อัปเดตสถานะ
function StatusForm({ projectId, milestone, initial, onDone }: { projectId: string; milestone: Milestone; initial: MilestoneStatus; onDone: () => void }) {
  const [status, setStatus] = useState(initial);
  const [note, setNote] = useState(milestone.statusNote ?? '');
  const save = useMutation({
    mutationFn: () => api.updateMilestone(projectId, milestone.id, { status, statusNote: note.trim() || null }),
    onSuccess: async () => {
      await invalidateProject(projectId);
      toast.success('Status updated.');
      onDone();
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label className="label" htmlFor="ms-status">
        Status
      </label>
      <select id="ms-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as MilestoneStatus)}>
        {MILESTONE_STATUS_ORDER.map((s) => (
          <option key={s} value={s}>
            {MILESTONE_STATUS[s].label}
          </option>
        ))}
      </select>
      <label className="label mt-4" htmlFor="ms-note">
        Note <span className="text-sm text-muted">(optional)</span>
      </label>
      <textarea
        id="ms-note"
        className="input h-auto min-h-[84px] py-2"
        maxLength={200}
        value={note}
        placeholder="e.g. Waiting for sensor parts from the vendor"
        onChange={(e) => setNote(e.target.value)}
      />
      <p className="mt-1 text-right text-[11px] text-muted">{note.length}/200</p>
      {save.error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {errorMessage(save.error)}
        </p>
      )}
      <ModalActions className="mt-5">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Update status'}
        </Button>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
      </ModalActions>
    </form>
  );
}

/** PM แก้ไขทุกช่องของ milestone */
export function MilestoneEditModal({
  projectId,
  milestone,
  members,
  onClose,
}: {
  projectId: string;
  milestone: Milestone | null;
  members: Member[];
  onClose: () => void;
}) {
  return (
    <Modal open={Boolean(milestone)} onClose={onClose} title="Edit milestone" size="md">
      {milestone && <EditForm projectId={projectId} milestone={milestone} members={members} onDone={onClose} />}
    </Modal>
  );
}

// ฟอร์มด้านใน modal แก้ไข milestone
function EditForm({ projectId, milestone, members, onDone }: { projectId: string; milestone: Milestone; members: Member[]; onDone: () => void }) {
  const [name, setName] = useState(milestone.name);
  const [ownerId, setOwnerId] = useState(milestone.owner?.id ?? '');
  const [startDate, setStartDate] = useState<string | null>(milestone.startDate);
  const [endDate, setEndDate] = useState<string | null>(milestone.endDate);
  const [status, setStatus] = useState(milestone.status);
  const [note, setNote] = useState(milestone.statusNote ?? '');
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () =>
      api.updateMilestone(projectId, milestone.id, {
        name: name.trim(),
        ownerId: ownerId || null,
        startDate: startDate!,
        endDate: endDate!,
        status,
        statusNote: note.trim() || null,
      }),
    onSuccess: async () => {
      await invalidateProject(projectId);
      toast.success('Milestone saved.');
      onDone();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Please enter a milestone name.');
    if (!startDate || !endDate) return setError('Please choose start and end dates.');
    if (endDate < startDate) return setError('The end date must be on or after the start date.');
    setError('');
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="edit-ms-name">
            Milestone name
          </label>
          <input id="edit-ms-name" className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="edit-ms-start">
            Start date
          </label>
          <DateField id="edit-ms-start" value={startDate} onChange={setStartDate} />
        </div>
        <div>
          <label className="label" htmlFor="edit-ms-end">
            End date
          </label>
          <DateField id="edit-ms-end" value={endDate} onChange={setEndDate} min={startDate ?? undefined} />
        </div>
        <div>
          <label className="label" htmlFor="edit-ms-owner">
            Owner
          </label>
          <select id="edit-ms-owner" className="input" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            <option value="">No owner</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="edit-ms-status">
            Status
          </label>
          <select id="edit-ms-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as MilestoneStatus)}>
            {MILESTONE_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {MILESTONE_STATUS[s].label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="edit-ms-note">
            Status note <span className="text-sm text-muted">(optional)</span>
          </label>
          <input id="edit-ms-note" className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <ModalActions>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
      </ModalActions>
    </form>
  );
}
