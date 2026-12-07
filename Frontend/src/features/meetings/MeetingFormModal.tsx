import { useMutation } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import Modal, { ModalActions } from '../../components/ui/Modal';
import { api, ApiError, type MeetingInput } from '../../lib/api';
import { errorMessage, toast } from '../../lib/feedback';
import { localDate, todayISO, toInstant, toTimeInput } from '../../lib/dates';
import { invalidateProject } from '../../lib/queryClient';
import type { Meeting } from '../../types/api';
import { useUser } from '../auth/AuthContext';
import { useMembers, useProjects } from '../projects/hooks';

interface MeetingFormModalProps {
  open: boolean;
  onClose: () => void;
  /** ล็อกให้เป็นประชุมของโปรเจกต์นี้ (ใช้ในแท็บ Meeting Minutes) */
  projectId?: string;
  /** ประชุมที่จะแก้ไข (ไม่ใส่ = สร้างใหม่) */
  meeting?: Meeting | null;
  /** แสดงช่องสรุปและข้อตัดสินใจด้วย ("New Meeting Minutes") */
  withMinutes?: boolean;
  onSaved?: (meeting: Meeting) => void;
}

/** modal สร้าง/แก้ไขประชุม */
export default function MeetingFormModal({ open, onClose, projectId, meeting, withMinutes = false, onSaved }: MeetingFormModalProps) {
  const [busy, setBusy] = useState(false);
  const title = meeting ? (withMinutes ? 'Meeting Minutes' : 'Edit Meeting') : withMinutes ? 'New Meeting Minutes' : 'New Meeting';
  return (
    <Modal open={open} onClose={onClose} title={title} size="lg" busy={busy}>
      {open && (
        <MeetingForm
          projectId={projectId ?? meeting?.projectId}
          meeting={meeting ?? null}
          withMinutes={withMinutes}
          onDone={onClose}
          onBusy={setBusy}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

// ฟอร์มด้านใน modal
function MeetingForm({
  projectId: fixedProjectId,
  meeting,
  withMinutes,
  onDone,
  onBusy,
  onSaved,
}: {
  projectId?: string;
  meeting: Meeting | null;
  withMinutes: boolean;
  onDone: () => void;
  onBusy: (b: boolean) => void;
  onSaved?: (m: Meeting) => void;
}) {
  const me = useUser();
  const projects = useProjects();
  const [projectId, setProjectId] = useState(fixedProjectId ?? '');
  const members = useMembers(projectId, Boolean(projectId));

  const [title, setTitle] = useState(meeting?.title ?? '');
  const [date, setDate] = useState<string | null>(meeting ? localDate(meeting.startsAt) : todayISO());
  const [start, setStart] = useState(meeting ? toTimeInput(meeting.startsAt) : '09:00');
  const [end, setEnd] = useState(meeting ? toTimeInput(meeting.endsAt) : '10:00');
  const [location, setLocation] = useState(meeting?.location ?? '');
  const [link, setLink] = useState(meeting?.link ?? '');
  const [attendeeIds, setAttendeeIds] = useState<string[]>(meeting ? meeting.attendees.map((a) => a.id) : [me.id]);
  const [summary, setSummary] = useState(meeting?.summary ?? '');
  const [decisions, setDecisions] = useState((meeting?.decisions ?? []).join('\n'));
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  // ถ้าหน้านี้ไม่ได้ล็อกโปรเจกต์ไว้ ให้เลือกโปรเจกต์แรกเป็นค่าเริ่มต้น
  useEffect(() => {
    if (!projectId && projects.data?.items.length) {
      const first = projects.data.items.find((p) => p.status !== 'completed') ?? projects.data.items[0];
      setProjectId(first.id);
    }
  }, [projectId, projects.data]);

  // เก็บเฉพาะผู้เข้าร่วมที่อยู่ในโปรเจกต์ที่เลือก
  useEffect(() => {
    if (!members.data) return;
    const ids = new Set(members.data.map((m) => m.id));
    setAttendeeIds((prev) => prev.filter((id) => ids.has(id)));
  }, [members.data]);

  const save = useMutation({
    mutationFn: (body: MeetingInput) => (meeting ? api.updateMeeting(projectId, meeting.id, body) : api.createMeeting(projectId, body)),
    onMutate: () => onBusy(true),
    onSuccess: async (saved) => {
      await invalidateProject(projectId);
      toast.success(meeting ? 'Meeting saved.' : 'Meeting created. Attendees were notified.');
      onSaved?.(saved);
      onDone();
    },
    onError: (err) => setError({ message: errorMessage(err), field: err instanceof ApiError ? err.field : undefined }),
    onSettled: () => onBusy(false),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!projectId) return setError({ message: 'Please choose a project.', field: 'projectId' });
    if (!title.trim()) return setError({ message: 'Please enter the agenda.', field: 'title' });
    if (!date) return setError({ message: 'Please choose a date.', field: 'date' });
    if (!start || !end || end <= start) return setError({ message: 'The end time must be after the start time.', field: 'endsAt' });
    setError(null);
    const body: MeetingInput = {
      title: title.trim(),
      startsAt: toInstant(date, start),
      endsAt: toInstant(date, end),
      location: location.trim() || null,
      link: link.trim() || null,
      attendeeIds,
    };
    if (withMinutes || meeting) {
      body.summary = summary.trim() || null;
      body.decisions = decisions
        .split('\n')
        .map((d) => d.trim())
        .filter(Boolean);
    }
    save.mutate(body);
  }

  const invalid = (field: string) => error?.field === field || undefined;
  const lockedProject = Boolean(fixedProjectId || meeting);
  const projectOptions = projects.data?.items ?? [];

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-x-7 gap-y-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="meeting-project">
            Project Name
          </label>
          <select
            id="meeting-project"
            className="input"
            value={projectId}
            disabled={lockedProject}
            onChange={(e) => setProjectId(e.target.value)}
            aria-invalid={invalid('projectId')}
          >
            {!projectId && <option value="">Choose a project</option>}
            {projectOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="meeting-title">
            Agenda
          </label>
          <input
            id="meeting-title"
            className="input"
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={invalid('title')}
          />
        </div>
      </div>

      {/* แบ่ง 4 คอลัมน์ ระยะห่างเท่ากับแถวแบบ 2 คอลัมน์: ช่อง Date ตรงกับ Project Name
          ส่วน Start/End แบ่งครึ่งคอลัมน์ Agenda ขอบและระยะห่างจึงตรงกับแถวอื่น */}
      <div className="mt-4 grid grid-cols-2 gap-x-7 gap-y-4 sm:grid-cols-4">
        <div className="col-span-2">
          <label className="label" htmlFor="meeting-date">
            Date
          </label>
          <DateField id="meeting-date" value={date} onChange={setDate} invalid={invalid('date')} />
        </div>
        <div>
          <label className="label" htmlFor="meeting-start">
            Start Time
          </label>
          <input id="meeting-start" type="time" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="meeting-end">
            End Time
          </label>
          <input
            id="meeting-end"
            type="time"
            className="input"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            aria-invalid={invalid('endsAt')}
          />
        </div>
      </div>

      <div className="mt-4 grid gap-x-7 gap-y-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="meeting-location">
            Location
          </label>
          <input
            id="meeting-location"
            className="input"
            value={location}
            maxLength={160}
            placeholder="e.g. ZOOM, Room 4B"
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="meeting-link">
            Link
          </label>
          <input
            id="meeting-link"
            type="url"
            className="input"
            value={link}
            placeholder="https://"
            onChange={(e) => setLink(e.target.value)}
            aria-invalid={invalid('link')}
          />
        </div>
      </div>

      <fieldset className="mt-6 rounded-[10px] border border-primary px-5 pt-2 pb-5">
        <legend className="px-1.5 text-base font-medium text-body">Attendees</legend>
        {!projectId ? (
          <p className="py-2 text-sm text-muted">Choose a project first.</p>
        ) : members.isLoading ? (
          <p className="py-2 text-sm text-muted">Loading members…</p>
        ) : (
          <div className="grid max-h-48 grid-cols-1 gap-x-6 gap-y-2.5 overflow-y-auto py-2 sm:grid-cols-2">
            {(members.data ?? []).map((m) => (
              <label key={m.id} className="flex min-w-0 cursor-pointer items-center gap-2.5 text-base text-body">
                <input
                  type="checkbox"
                  className="size-[18px] shrink-0 accent-primary"
                  checked={attendeeIds.includes(m.id)}
                  onChange={() =>
                    setAttendeeIds((prev) => (prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]))
                  }
                />
                <span className="truncate">
                  {m.displayName} {m.jobTitle && <span className="text-[#b5b5b5]">{m.jobTitle}</span>}
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {(withMinutes || meeting) && (
        <div className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="meeting-summary">
              Meeting summary
            </label>
            <textarea
              id="meeting-summary"
              className="input h-auto min-h-[96px] py-2"
              value={summary}
              maxLength={5000}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="meeting-decisions">
              Decisions <span className="text-sm text-muted">(one per line)</span>
            </label>
            <textarea
              id="meeting-decisions"
              className="input h-auto min-h-[84px] py-2"
              value={decisions}
              onChange={(e) => setDecisions(e.target.value)}
              placeholder={'Drop SMS notifications and use push instead\nMove MQTT testing to next week'}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error.message}
        </p>
      )}

      <ModalActions>
        <Button type="submit" size="lg" className="min-w-[150px]" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : meeting ? 'Save' : 'Create'}
        </Button>
        <Button variant="outline" size="lg" className="min-w-[170px]" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
      </ModalActions>
    </form>
  );
}
