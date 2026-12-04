import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import { Panel } from '../../components/ui/Card';
import DateField from '../../components/ui/DateField';
import { TrashIcon } from '../../components/icons';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/dates';
import { errorMessage, toast } from '../../lib/feedback';
import { queryClient } from '../../lib/queryClient';
import type { CalendarNote } from '../../types/api';

/**
 * PM notes on the team calendar: important dates ("Client demo") or
 * general rules without a date ("Every Saturday and Sunday off").
 */
export default function CalendarNotes({ projectId, notes, isPm }: { projectId: string; notes: CalendarNote[]; isPm: boolean }) {
  const [note, setNote] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [error, setError] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['project', projectId, 'availability'] });

  const add = useMutation({
    mutationFn: () => api.addNote(projectId, { note: note.trim(), day }),
    onSuccess: () => {
      setNote('');
      setDay(null);
      return refresh();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: (noteId: string) => api.deleteNote(projectId, noteId),
    onSuccess: refresh,
    onError: toast.error,
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return setError('Please write the note.');
    setError('');
    add.mutate();
  }

  const general = notes.filter((n) => !n.day);
  const dated = notes.filter((n) => n.day).sort((a, b) => a.day!.localeCompare(b.day!));

  return (
    <Panel title="Calendar notes" aside={isPm ? 'Only the project manager can add notes' : 'Notes from the project manager'}>
      {notes.length ? (
        <ul className="space-y-2">
          {[...general, ...dated].map((n) => (
            <li key={n.id} className="flex items-start gap-3 rounded-xl bg-surface px-3.5 py-2.5">
              <span className="mt-0.5 shrink-0 rounded-full bg-primary-100 px-2 py-0.5 text-[10px] font-bold text-navy">
                {n.day ? formatDate(n.day) : 'General'}
              </span>
              <p className="min-w-0 flex-1 text-[13px] text-ink">
                {n.note}
                {n.createdBy && <span className="ml-1.5 text-[11px] text-muted">— {n.createdBy.displayName}</span>}
              </p>
              {isPm && (
                <button
                  type="button"
                  onClick={() => remove.mutate(n.id)}
                  className="rounded-md p-1 text-muted hover:bg-danger/5 hover:text-danger"
                  aria-label="Delete note"
                >
                  <TrashIcon size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-muted">No notes for this month.</p>
      )}

      {isPm && (
        <form onSubmit={handleSubmit} noValidate className="mt-4">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_auto]">
            <input
              className="input-sm h-10"
              placeholder="e.g. Client demo, or: Every Saturday and Sunday off"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              aria-label="Note"
            />
            <DateField className="input-sm h-10" value={day} onChange={setDay} optional placeholder="No date (general)" aria-label="Date" />
            <Button type="submit" variant="navy" size="sm" className="h-10" disabled={add.isPending}>
              Add note
            </Button>
          </div>
          {error && (
            <p className="mt-1.5 text-[13px] text-danger" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </Panel>
  );
}
