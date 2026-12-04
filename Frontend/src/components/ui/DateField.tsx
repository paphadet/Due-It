import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { formatDate, todayISO } from '../../lib/dates';
import { CalendarHeartIcon, ChevronIcon } from '../icons';

interface DateFieldProps {
  value: string | null;
  onChange: (value: string | null) => void;
  id?: string;
  placeholder?: string;
  /** Shows a "Clear" button. */
  optional?: boolean;
  min?: string;
  max?: string;
  className?: string;
  invalid?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * Date picker that always shows Gregorian dates ("25 Sep 2026"). The native
 * <input type="date"> follows the browser locale, which shows Buddhist-era
 * years (2569) on Thai systems.
 */
export default function DateField({
  value,
  onChange,
  id,
  placeholder = 'Select date',
  optional = false,
  min,
  max,
  className = 'input',
  invalid,
  disabled,
  'aria-label': ariaLabel,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfMonth(parseISO(value ?? todayISO())));
  const root = useRef<HTMLDivElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (open) setMonth(startOfMonth(parseISO(value ?? todayISO())));
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Close only the picker, not the modal around it.
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    root.current?.addEventListener('keydown', onKey);
    const el = root.current;
    return () => {
      document.removeEventListener('mousedown', onDown);
      el?.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
  const today = todayISO();

  function pick(iso: string | null) {
    onChange(iso);
    setOpen(false);
  }

  return (
    <div ref={root} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        className={cn(className, 'flex items-center justify-between gap-2 text-left')}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={cn('truncate', !value && 'text-muted/80')}>{value ? formatDate(value) : placeholder}</span>
        <CalendarHeartIcon size={16} className="shrink-0 text-muted" />
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Choose date"
          className="absolute top-full left-0 z-40 mt-1.5 w-[276px] rounded-2xl border border-line bg-white p-3 shadow-[0_16px_40px_rgb(15_35_70/0.18)]"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              className="rounded-full p-1 text-navy hover:bg-surface"
              onClick={() => setMonth((m) => addMonths(m, -1))}
              aria-label="Previous month"
            >
              <ChevronIcon dir="left" size={18} />
            </button>
            <span className="text-[13px] font-bold text-ink">{format(month, 'MMMM yyyy')}</span>
            <button
              type="button"
              className="rounded-full p-1 text-navy hover:bg-surface"
              onClick={() => setMonth((m) => addMonths(m, 1))}
              aria-label="Next month"
            >
              <ChevronIcon dir="right" size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAYS.map((d) => (
              <span key={d} className="py-1 text-[10px] font-semibold text-muted">
                {d}
              </span>
            ))}
            {days.map((d) => {
              const iso = format(d, 'yyyy-MM-dd');
              const outOfRange = (min && iso < min) || (max && iso > max);
              const selected = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={Boolean(outOfRange)}
                  onClick={() => pick(iso)}
                  aria-label={formatDate(iso)}
                  aria-pressed={selected}
                  className={cn(
                    'h-8 rounded-lg text-[12px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30',
                    !isSameMonth(d, month) && 'text-muted/60',
                    selected ? 'bg-primary text-white' : 'text-ink hover:bg-primary-50',
                    !selected && iso === today && 'ring-1 ring-primary ring-inset',
                  )}
                >
                  {format(d, 'd')}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <button type="button" className="text-[12px] font-semibold text-primary hover:underline" onClick={() => pick(today)}>
              Today
            </button>
            {optional && (
              <button type="button" className="text-[12px] font-semibold text-muted hover:text-ink" onClick={() => pick(null)}>
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
