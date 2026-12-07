import { differenceInCalendarDays, eachMonthOfInterval, endOfMonth, format, max as maxDate, min as minDate, parseISO, startOfMonth } from 'date-fns';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { formatDate } from '../../lib/dates';

export interface TimelineRow {
  id: string;
  label: ReactNode;
  sub?: ReactNode;
  start: string;
  end: string;
  /** แถบตั้งแต่วันเริ่มถึงวันจบ */
  barClassName: string;
  /** ส่วนที่ทำเสร็จแล้ว ระบายสีเข้มกว่า (0–100) ไม่ใส่ก็ได้ */
  progress?: number;
  progressClassName?: string;
  href?: string;
  title?: string;
}

interface TimelineProps {
  rows: TimelineRow[];
  firstColumn: string;
  today: string;
  /** รูปแบบชื่อเดือนเมื่อมีไม่เกิน 6 คอลัมน์ */
  monthFormat?: string;
  /** จำนวนเดือนที่เผื่อแสดงก่อนแถบแรกและหลังแถบสุดท้าย */
  padMonths?: number;
  minWidth?: number;
}

/**
 * ตารางรายเดือนพร้อมแถบแนวนอน ใช้กับ "Timeline all projects" (หน้า Home/Plan) และ Gantt chart ของ milestone
 * แถบวางตำแหน่งตามวัน จึงตรงกับเส้น "Today"
 */
export default function Timeline({ rows, firstColumn, today, monthFormat = 'MMMM yyyy', padMonths = 0, minWidth = 760 }: TimelineProps) {
  const todayDate = parseISO(today);
  const starts = rows.map((r) => parseISO(r.start));
  const ends = rows.map((r) => parseISO(r.end));
  const rangeStart = startOfMonth(minDate([...starts, todayDate]));
  const rangeEnd = endOfMonth(maxDate([...ends, todayDate]));
  const from = padMonths ? startOfMonth(new Date(rangeStart.getFullYear(), rangeStart.getMonth() - padMonths, 1)) : rangeStart;
  const to = padMonths ? endOfMonth(new Date(rangeEnd.getFullYear(), rangeEnd.getMonth() + padMonths, 1)) : rangeEnd;
  const months = eachMonthOfInterval({ start: from, end: to });
  const totalDays = differenceInCalendarDays(to, from) + 1;
  const pct = (d: Date) => (differenceInCalendarDays(d, from) / totalDays) * 100;
  const todayPct = pct(todayDate) + 50 / totalDays;
  // ถ้ามีหลายคอลัมน์ ใช้ชื่อเดือนแบบย่อ "Jun 26 · Jul · Aug … Jan 27" จะได้พอดีช่อง
  const monthLabel = (m: Date, i: number) =>
    months.length <= 6 ? format(m, monthFormat) : i === 0 || m.getMonth() === 0 ? format(m, 'MMM yy') : format(m, 'MMM');

  const grid = (
    <div className="pointer-events-none absolute inset-0 flex" aria-hidden="true">
      {months.map((m) => {
        const days = differenceInCalendarDays(endOfMonth(m), m) + 1;
        return <div key={m.toISOString()} className="h-full border-l border-line first:border-l-0" style={{ width: `${(days / totalDays) * 100}%` }} />;
      })}
    </div>
  );

  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth }} className="text-[12px]">
        {/* หัวตาราง (ชื่อเดือน) */}
        <div className="flex bg-primary-100 font-semibold text-ink">
          <div className="w-[200px] shrink-0 px-4 py-2.5 text-[11px]">{firstColumn}</div>
          <div className="relative flex min-w-0 flex-1">
            {months.map((m, i) => {
              const days = differenceInCalendarDays(endOfMonth(m), m) + 1;
              return (
                <div
                  key={m.toISOString()}
                  className="truncate border-l border-white/70 px-1.5 py-2.5 text-[11px]"
                  style={{ width: `${(days / totalDays) * 100}%` }}
                >
                  {monthLabel(m, i)}
                </div>
              );
            })}
          </div>
        </div>

        {/* แถวข้อมูล */}
        <div className="relative">
          {rows.map((row) => {
            const left = pct(parseISO(row.start));
            const width = Math.max(((differenceInCalendarDays(parseISO(row.end), parseISO(row.start)) + 1) / totalDays) * 100, 0.6);
            const label = (
              <>
                <span className="block font-semibold text-ink">{row.label}</span>
                {row.sub && <span className="mt-0.5 block text-[10.5px] font-normal text-muted">{row.sub}</span>}
              </>
            );
            return (
              <div key={row.id} className="flex min-h-[46px] border-b border-line last:border-b-0">
                <div className="flex w-[200px] shrink-0 items-center px-4 py-2">
                  {row.href ? (
                    <Link to={row.href} className="min-w-0 hover:underline">
                      {label}
                    </Link>
                  ) : (
                    <div className="min-w-0">{label}</div>
                  )}
                </div>
                <div className="relative min-w-0 flex-1">
                  {grid}
                  <div
                    className={cn('absolute top-1/2 h-[18px] -translate-y-1/2 overflow-hidden rounded-[5px]', row.barClassName)}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    title={row.title ?? `${formatDate(row.start)} – ${formatDate(row.end)}`}
                  >
                    {row.progress !== undefined && row.progress > 0 && (
                      <div className={cn('h-full', row.progressClassName ?? 'bg-navy')} style={{ width: `${Math.min(100, row.progress)}%` }} />
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* เส้นวันนี้ วาดทับเฉพาะส่วนที่เป็นแถบ */}
          {todayPct >= 0 && todayPct <= 100 && (
            <div className="pointer-events-none absolute inset-y-0 right-0 left-[200px]" aria-hidden="true">
              <div className="absolute inset-y-0 w-[1.5px] bg-[#c08a2c]" style={{ left: `${todayPct}%` }}>
                <span className="absolute top-1 left-1.5 text-[10px] font-semibold text-[#a8741b]">Today</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
