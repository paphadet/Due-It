import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import DateField from '../../components/ui/DateField';
import { api } from '../../lib/api';
import { errorMessage, toast } from '../../lib/feedback';
import { invalidateProject } from '../../lib/queryClient';
import type { ProjectSummary } from '../../types/api';

/** Inline "add milestone" row above the milestone table (PM only). */
export default function AddMilestoneForm({ project }: { project: ProjectSummary }) {
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState('');
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: () =>
      api.createMilestone(project.id, { name: name.trim(), startDate: startDate!, endDate: endDate!, ownerId: ownerId || null }),
    onSuccess: async () => {
      setName('');
      setStartDate(null);
      setEndDate(null);
      await invalidateProject(project.id);
      toast.success('Milestone added.');
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Please enter a milestone name.');
    if (!startDate || !endDate) return setError('Please choose a start and end date.');
    if (endDate < startDate) return setError('The end date must be on or after the start date.');
    setError('');
    create.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card px-5 py-4">
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
        <div>
          <label className="label-sm" htmlFor="ms-name">
            Milestone name
          </label>
          <input
            id="ms-name"
            className="input-sm"
            placeholder="e.g. User Acceptance Test"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="label-sm" htmlFor="ms-start">
            Start date
          </label>
          <DateField id="ms-start" className="input-sm" value={startDate} onChange={setStartDate} min={project.startDate} />
        </div>
        <div>
          <label className="label-sm" htmlFor="ms-end">
            End date
          </label>
          <DateField id="ms-end" className="input-sm" value={endDate} onChange={setEndDate} min={startDate ?? project.startDate} />
        </div>
        <div>
          <label className="label-sm" htmlFor="ms-owner">
            Owner
          </label>
          <select id="ms-owner" className="input-sm" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            <option value="">No owner</option>
            {project.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="navy" size="sm" disabled={create.isPending}>
          {create.isPending ? 'Adding…' : '+ Add milestone'}
        </Button>
      </div>
      {error && (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
