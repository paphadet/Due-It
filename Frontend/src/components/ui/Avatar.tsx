import { cn } from '../../lib/cn';
import { avatarColor, initials } from '../../lib/users';
import type { UserLite } from '../../types/api';

type Person = Pick<UserLite, 'id' | 'displayName' | 'avatarEmoji' | 'avatarUrl'>;

const SIZES = {
  xs: 'size-5 text-[8px]',
  sm: 'size-6 text-[9px]',
  md: 'size-[34px] text-[13px]',
  lg: 'size-[60px] text-2xl',
};

/** รูปโปรไฟล์: ตัวอักษรย่อบนวงกลม (เช่น "PK", "TG") หรืออีโมจิ / รูปของผู้ใช้ */
export function Avatar({ user, size = 'sm', className }: { user: Person; size?: keyof typeof SIZES; className?: string }) {
  const base = cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold', SIZES[size], className);
  if (user.avatarUrl) {
    return <img src={user.avatarUrl} alt="" className={cn(base, 'object-cover')} referrerPolicy="no-referrer" />;
  }
  if (user.avatarEmoji) {
    return (
      <span className={cn(base, 'bg-white')} aria-hidden="true">
        <span className={size === 'lg' ? 'text-[34px]' : size === 'md' ? 'text-lg' : 'text-xs'}>{user.avatarEmoji}</span>
      </span>
    );
  }
  return (
    <span className={cn(base, 'text-white')} style={{ backgroundColor: avatarColor(user.id) }} aria-hidden="true">
      {initials(user.displayName)}
    </span>
  );
}

/** รูปโปรไฟล์หลายคนวางซ้อนกัน (เช่น TG TL HS CK) */
export function AvatarStack({ users, max = 5, size = 'md' }: { users: Person[]; max?: number; size?: keyof typeof SIZES }) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <div className="flex items-center" aria-label={users.map((u) => u.displayName).join(', ')}>
      {shown.map((u, i) => (
        <span key={u.id} className={cn('rounded-full ring-2 ring-white', i > 0 && '-ml-2')} title={u.displayName}>
          <Avatar user={u} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span
          className={cn(
            '-ml-2 inline-flex items-center justify-center rounded-full bg-primary-100 font-semibold text-navy ring-2 ring-white',
            SIZES[size],
          )}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}

/** รูปโปรไฟล์ + ชื่อ แบบที่ใช้ในตาราง task และบันทึกการประชุม */
export function UserChip({ user, className, pill }: { user: Person | null; className?: string; pill?: boolean }) {
  if (!user) return <span className={cn('text-[12px] text-muted', className)}>Unassigned</span>;
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-ink',
        pill && 'rounded-full bg-surface py-0.5 pr-2.5 pl-0.5',
        className,
      )}
    >
      <Avatar user={user} size="sm" />
      <span className="truncate">{user.displayName}</span>
    </span>
  );
}
