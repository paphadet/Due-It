// ปุ่มเลื่อนไปเดือนก่อนหน้า / ถัดไป พร้อมชื่อเดือน
import { ChevronIcon } from '../../components/icons';
import { currentMonth, formatMonth, shiftMonth } from '../../lib/dates';

export default function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, -1))}
        className="rounded-full border border-line bg-white p-1.5 text-navy hover:bg-surface"
        aria-label="Previous month"
      >
        <ChevronIcon dir="left" size={18} />
      </button>
      <h2 className="min-w-[150px] text-center text-[15px] font-bold text-ink" aria-live="polite">
        {formatMonth(month)}
      </h2>
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, 1))}
        className="rounded-full border border-line bg-white p-1.5 text-navy hover:bg-surface"
        aria-label="Next month"
      >
        <ChevronIcon dir="right" size={18} />
      </button>
      {month !== currentMonth() && (
        <button type="button" onClick={() => onChange(currentMonth())} className="ml-1 text-[12px] font-semibold text-primary hover:underline">
          This month
        </button>
      )}
    </div>
  );
}
