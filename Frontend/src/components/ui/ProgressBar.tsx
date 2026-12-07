import { cn } from '../../lib/cn';

interface ProgressBarProps {
  value: number;
  /** เส้นแนวตั้งบางๆ เช่น จุดที่ตามแผนควรไปถึงแล้ว */
  marker?: number;
  markerLabel?: string;
  className?: string;
  trackClassName?: string;
  barClassName?: string;
  label?: string;
}

/** แถบแสดงความคืบหน้า (0–100) */
export default function ProgressBar({
  value,
  marker,
  markerLabel,
  className,
  trackClassName = 'bg-[#e4e8ee]',
  barClassName = 'bg-primary',
  label,
}: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn('relative h-2 w-full rounded-full', trackClassName, className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
    >
      <div className={cn('h-full rounded-full', barClassName)} style={{ width: `${pct}%` }} />
      {marker !== undefined && (
        <div
          className="absolute -top-2 -bottom-2 w-px bg-danger"
          style={{ left: `${Math.max(0, Math.min(100, marker))}%` }}
          title={markerLabel}
        />
      )}
    </div>
  );
}
