import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Summary tile (Figma: "Project Managed 5 / All Project", "Overall Progress 40%"). */
export function StatCard({
  title,
  value,
  sub,
  highlight = false,
  children,
  className,
}: {
  title: string;
  value: ReactNode;
  sub?: ReactNode;
  highlight?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex min-h-[142px] flex-col justify-center rounded-[20px] px-5 py-5',
        highlight ? 'bg-primary text-white' : 'border border-ink bg-white text-body',
        className,
      )}
    >
      <p className="text-base">{title}</p>
      <p className={cn('mt-0.5 text-[34px] leading-tight font-bold', !highlight && 'text-body')}>{value}</p>
      {sub && <p className="mt-1 text-base">{sub}</p>}
      {children}
    </div>
  );
}

/** White card with a bold title row (Figma: "Milestones", "Team workload", "Gantt Chart"). */
export function Panel({
  title,
  aside,
  children,
  className,
  bodyClassName,
  flush = false,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** No side/bottom padding: the body (a table or chart) runs edge to edge. */
  flush?: boolean;
}) {
  return (
    <section className={cn('card shadow-[0_1px_2px_rgb(15_35_70/0.04)]', className)}>
      {(title || aside) && (
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-5 pb-3">
          {title && <h2 className="text-[15px] font-bold text-ink">{title}</h2>}
          {aside && <div className="text-[11px] text-muted">{aside}</div>}
        </header>
      )}
      <div className={cn(!flush && 'px-5 pb-5', !flush && !title && !aside && 'pt-5', bodyClassName)}>{children}</div>
    </section>
  );
}

/** Rounded filter chip (Figma: "All (5)", "In Progress (4)", "Everyone"). */
export function Chip({
  active,
  onClick,
  children,
  size = 'lg',
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  size?: 'lg' | 'sm';
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full border-2 border-primary whitespace-nowrap transition-colors',
        size === 'lg' ? 'h-[42px] px-5 text-lg' : 'h-8 border px-3.5 text-[12px] font-semibold',
        active ? 'bg-primary text-white' : 'bg-white text-primary hover:bg-primary-50',
        size === 'sm' && !active && 'border-line text-navy',
        size === 'sm' && active && 'border-navy bg-navy',
      )}
    >
      {children}
    </button>
  );
}
