import { useState, type KeyboardEvent } from 'react';
import Button from '../../components/ui/Button';
import { XIcon } from '../../components/icons';
import { cn } from '../../lib/cn';
import { useCollaborators } from './hooks';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface InvitePickerProps {
  userIds: string[];
  onUserIdsChange: (ids: string[]) => void;
  emails: string[];
  onEmailsChange: (emails: string[]) => void;
  /** People already in (or invited to) the project. */
  excludeIds?: Set<string>;
  legend?: string;
}

/**
 * Who to invite: a checkbox list of people you have worked with before,
 * plus an email box for anyone else with a DueIT account.
 */
export default function InvitePicker({
  userIds,
  onUserIdsChange,
  emails,
  onEmailsChange,
  excludeIds,
  legend = 'Team Members',
}: InvitePickerProps) {
  const { data: collaborators = [], isLoading } = useCollaborators();
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState('');
  const people = collaborators.filter((u) => !excludeIds?.has(u.id));

  function toggle(id: string) {
    onUserIdsChange(userIds.includes(id) ? userIds.filter((x) => x !== id) : [...userIds, id]);
  }

  function addEmails(raw: string) {
    const parts = raw
      .split(/[\s,;]+/)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (!parts.length) return;
    const bad = parts.find((p) => !EMAIL.test(p));
    if (bad) {
      setDraftError(`"${bad}" is not a valid email address.`);
      return;
    }
    onEmailsChange([...new Set([...emails, ...parts])]);
    setDraft('');
    setDraftError('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addEmails(draft);
    }
  }

  return (
    <fieldset className="rounded-[10px] border border-primary px-5 pt-2 pb-5">
      <legend className="px-1.5 text-base font-medium text-body">{legend}</legend>

      {isLoading ? (
        <p className="py-2 text-sm text-muted">Loading people…</p>
      ) : people.length ? (
        <div className="grid max-h-52 grid-cols-1 gap-x-6 gap-y-2.5 overflow-y-auto py-2 sm:grid-cols-2">
          {people.map((u) => (
            <label key={u.id} className="flex min-w-0 cursor-pointer items-center gap-2.5 text-base text-body">
              <input
                type="checkbox"
                className="size-[18px] shrink-0 accent-primary"
                checked={userIds.includes(u.id)}
                onChange={() => toggle(u.id)}
              />
              <span className="truncate">
                {u.displayName} {u.jobTitle && <span className="text-[#b5b5b5]">{u.jobTitle}</span>}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="py-2 text-sm text-muted">People you have shared a project with will appear here.</p>
      )}

      <div className="mt-3">
        <label className="mb-1 block text-sm font-medium text-body" htmlFor="invite-email">
          Invite by email
        </label>
        <div className="flex gap-2">
          <input
            id="invite-email"
            type="email"
            className="input h-[38px]"
            placeholder="name@company.com"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setDraftError('');
            }}
            onKeyDown={onKeyDown}
            onBlur={() => draft.trim() && addEmails(draft)}
            aria-invalid={Boolean(draftError)}
          />
          <Button variant="outline" size="md" onClick={() => addEmails(draft)} disabled={!draft.trim()}>
            Add
          </Button>
        </div>
        {draftError && <p className="mt-1 text-[13px] text-danger">{draftError}</p>}
        <p className="mt-1 text-[12px] text-muted">They need a DueIT account. We email them a link to accept.</p>
        {emails.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {emails.map((email) => (
              <li
                key={email}
                className={cn('flex items-center gap-1 rounded-full bg-primary-50 py-1 pr-1.5 pl-3 text-[13px] font-medium text-primary')}
              >
                {email}
                <button
                  type="button"
                  className="rounded-full p-0.5 hover:bg-primary-100"
                  onClick={() => onEmailsChange(emails.filter((x) => x !== email))}
                  aria-label={`Remove ${email}`}
                >
                  <XIcon size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </fieldset>
  );
}

/** Toast text for an invite call. */
export function describeInviteResult(result: { sent: { emailed: boolean }[]; errors: { target: string; error: string }[] }) {
  const parts: string[] = [];
  if (result.sent.length) {
    parts.push(`${result.sent.length} invitation${result.sent.length > 1 ? 's' : ''} sent.`);
    if (result.sent.some((s) => !s.emailed)) parts.push('Email is not configured, so the links were logged on the server.');
  }
  return { message: parts.join(' '), errors: result.errors.map((e) => `${e.target}: ${e.error}`) };
}
