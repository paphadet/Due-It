import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import Modal, { ModalActions } from '../../components/ui/Modal';
import { Avatar } from '../../components/ui/Avatar';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { errorMessage, toast } from '../../lib/feedback';
import { queryClient } from '../../lib/queryClient';
import { useAuth, useUser } from '../auth/AuthContext';

// ตัวเลือกอีโมจิรูปโปรไฟล์ และตำแหน่งงาน
const EMOJIS = ['🦋', '🐳', '🦊', '🐼', '🐯', '🦉', '🐙', '🐝', '🌻', '🌵', '🍀', '🔥', '⭐', '🚀', '🎧', '☕'];
const JOB_TITLES = ['Project Manager', 'Junior PM', 'Dev', 'Frontend Dev', 'Backend Dev', 'QA', 'UX/UI', 'Designer'];

/** แก้ไขชื่อที่แสดง ตำแหน่ง และอีโมจิรูปโปรไฟล์ (เปิดจากการ์ดผู้ใช้ใน sidebar) */
export default function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Your profile" size="sm">
      {open && <ProfileForm onDone={onClose} />}
    </Modal>
  );
}

function ProfileForm({ onDone }: { onDone: () => void }) {
  const user = useUser();
  const { setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [jobTitle, setJobTitle] = useState(user.jobTitle ?? '');
  const [avatarEmoji, setAvatarEmoji] = useState<string | null>(user.avatarEmoji);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Please enter a display name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { user: next } = await api.updateProfile({
        displayName: displayName.trim(),
        jobTitle: jobTitle.trim() || null,
        avatarEmoji,
      });
      setUser(next);
      // ชื่อและรูปโปรไฟล์แสดงอยู่ทุกหน้า เลยรีเฟรชข้อมูลทั้งหมด
      await queryClient.invalidateQueries();
      toast.success('Profile updated.');
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const preview = { ...user, displayName: displayName || user.username, avatarEmoji, avatarUrl: avatarEmoji ? null : user.avatarUrl };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5 flex items-center gap-4">
        <Avatar user={preview} size="lg" className="ring-1 ring-line" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-ink">{displayName || user.username}</p>
          <p className="truncate text-sm text-muted">
            @{user.username} · {user.email}
          </p>
        </div>
      </div>

      <label className="label" htmlFor="profile-name">
        Display name
      </label>
      <input
        id="profile-name"
        className="input"
        value={displayName}
        maxLength={60}
        onChange={(e) => setDisplayName(e.target.value)}
        aria-invalid={Boolean(error)}
      />

      <label className="label mt-4" htmlFor="profile-title">
        Job title
      </label>
      <input
        id="profile-title"
        className="input"
        list="job-titles"
        value={jobTitle}
        maxLength={60}
        placeholder="e.g. Dev, QA, UX/UI"
        onChange={(e) => setJobTitle(e.target.value)}
      />
      <datalist id="job-titles">
        {JOB_TITLES.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <fieldset className="mt-4">
        <legend className="label">Avatar</legend>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setAvatarEmoji(null)}
            className={cn(
              'h-10 rounded-full border px-3 text-[12px] font-semibold transition-colors',
              avatarEmoji === null ? 'border-primary bg-primary-50 text-primary' : 'border-line text-body hover:bg-surface',
            )}
            aria-pressed={avatarEmoji === null}
          >
            {user.avatarUrl ? 'Photo' : 'Initials'}
          </button>
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setAvatarEmoji(emoji)}
              className={cn(
                'size-10 rounded-full border text-xl transition-colors',
                avatarEmoji === emoji ? 'border-primary bg-primary-50' : 'border-line hover:bg-surface',
              )}
              aria-pressed={avatarEmoji === emoji}
              aria-label={`Use ${emoji} as avatar`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </fieldset>

      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <ModalActions>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="outline" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
      </ModalActions>
    </form>
  );
}
