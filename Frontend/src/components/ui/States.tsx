// สถานะทั่วไปของหน้า: กำลังโหลด, ไม่มีข้อมูล และเกิดข้อผิดพลาด (พร้อมปุ่มลองใหม่)
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { errorMessage } from '../../lib/feedback';
import Button from './Button';

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-block size-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary', className)}
      aria-hidden="true"
    />
  );
}

export function Loading({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center gap-3 py-16 text-sm text-muted', className)} role="status">
      <Spinner />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-10 text-center', className)}>
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-md text-[13px] text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 rounded-2xl bg-danger/5 px-6 py-10 text-center', className)} role="alert">
      <p className="text-[14px] font-medium text-danger">{errorMessage(error)}</p>
      {onRetry && (
        <Button size="sm" variant="subtle" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
