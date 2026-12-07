import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import Modal, { ModalActions } from '../../components/ui/Modal';
import { api, ApiError } from '../../lib/api';
import { errorMessage, toast } from '../../lib/feedback';
import { invalidateProject, keys, queryClient } from '../../lib/queryClient';
import type { ProjectSummary } from '../../types/api';
import InvitePicker, { describeInviteResult } from './InvitePicker';

interface ProjectFormModalProps {
  open: boolean;
  onClose: () => void;
  /** โปรเจกต์ที่จะแก้ไข (ไม่ใส่ = สร้างใหม่) */
  project?: ProjectSummary;
}

/** modal "New Project" (ใช้แก้ไขชื่อ ลูกค้า และวันที่ด้วย) */
export default function ProjectFormModal({ open, onClose, project }: ProjectFormModalProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit Project' : 'New Project'} busy={busy} size="lg">
      {open && <ProjectForm project={project} onDone={onClose} onBusy={setBusy} />}
    </Modal>
  );
}

// ฟอร์มด้านใน modal
function ProjectForm({ project, onDone, onBusy }: { project?: ProjectSummary; onDone: () => void; onBusy: (b: boolean) => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState(project?.name ?? '');
  const [shortName, setShortName] = useState(project?.shortName ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [startDate, setStartDate] = useState<string | null>(project?.startDate ?? null);
  const [endDate, setEndDate] = useState<string | null>(project?.endDate ?? null);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [emails, setEmails] = useState<string[]>([]);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError({ message: 'Please enter a project name.', field: 'name' });
    if (!startDate) return setError({ message: 'Please choose a start date.', field: 'startDate' });
    if (!endDate) return setError({ message: 'Please choose a delivery date.', field: 'endDate' });
    if (endDate < startDate) return setError({ message: 'The delivery date must be on or after the start date.', field: 'endDate' });

    setError(null);
    setSaving(true);
    onBusy(true);
    const body = { name: name.trim(), shortName: shortName.trim() || undefined, client: client.trim() || null, startDate, endDate };
    try {
      if (project) {
        await api.updateProject(project.id, body);
        await invalidateProject(project.id);
        toast.success('Project updated.');
        onDone();
      } else {
        const { project: created, invitations } = await api.createProject({ ...body, inviteUserIds: userIds, inviteEmails: emails });
        await queryClient.invalidateQueries({ queryKey: keys.projects });
        const { message, errors } = describeInviteResult(invitations);
        toast.success(`Project created.${message ? ` ${message}` : ''}`);
        errors.forEach((msg) => toast.error(msg));
        onDone();
        navigate(`/projects/${created.id}/dashboard`);
      }
    } catch (err) {
      setError({ message: errorMessage(err), field: err instanceof ApiError ? err.field : undefined });
    } finally {
      setSaving(false);
      onBusy(false);
    }
  }

  const invalid = (field: string) => error?.field === field || undefined;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-x-7 gap-y-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="project-name">
            Project Name
          </label>
          <input
            id="project-name"
            className="input"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={invalid('name')}
            autoFocus
          />
        </div>
        <div>
          <label className="label" htmlFor="project-client">
            Client
          </label>
          <input id="project-client" className="input" value={client} maxLength={120} onChange={(e) => setClient(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="project-start">
            Start Date
          </label>
          <DateField id="project-start" value={startDate} onChange={setStartDate} invalid={invalid('startDate')} />
        </div>
        <div>
          <label className="label" htmlFor="project-end">
            Delivery Date
          </label>
          <DateField id="project-end" value={endDate} onChange={setEndDate} min={startDate ?? undefined} invalid={invalid('endDate')} />
        </div>
        <div>
          <label className="label" htmlFor="project-short">
            Folder label <span className="text-sm text-muted">(optional)</span>
          </label>
          <input
            id="project-short"
            className="input"
            value={shortName}
            maxLength={16}
            placeholder={name.trim().split(/\s+/)[0] || 'e.g. Voter'}
            onChange={(e) => setShortName(e.target.value)}
            aria-invalid={invalid('shortName')}
          />
        </div>
      </div>

      {!project && (
        <div className="mt-6">
          <InvitePicker userIds={userIds} onUserIdsChange={setUserIds} emails={emails} onEmailsChange={setEmails} />
        </div>
      )}

      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error.message}
        </p>
      )}

      <ModalActions>
        <Button type="submit" size="lg" className="min-w-[150px]" disabled={saving}>
          {saving ? 'Saving…' : project ? 'Save' : 'Create'}
        </Button>
        <Button variant="outline" size="lg" className="min-w-[170px]" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
      </ModalActions>
    </form>
  );
}
