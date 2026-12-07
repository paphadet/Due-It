import { useMutation } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Avatar } from '../../components/ui/Avatar';
import { cn } from '../../lib/cn';
import { formatDate } from '../../lib/dates';
import { toast } from '../../lib/feedback';
import { keys, queryClient } from '../../lib/queryClient';
import { api } from '../../lib/api';
import type { Availability } from '../../types/api';
import { useUser } from '../auth/AuthContext';

const isWeekend = (iso: string) => {
  const d = parseISO(iso).getDay();
  return d === 0 || d === 6;
};

/** ตารางว่าใครว่างวันไหน แต่ละคนกดสลับวันหยุดได้แค่แถวของตัวเอง */
export default function AvailabilityGrid({ projectId, data }: { projectId: string; data: Availability }) {
  const me = useUser();
  const key = keys.availability(projectId, data.month);
  const total = data.members.length;
  const noteDays = new Set(data.notes.flatMap((n) => (n.day ? [n.day] : [])));

  const toggle = useMutation({
    mutationFn: ({ date, off }: { date: string; off: boolean }) => api.setDayOff(projectId, date, off),
    onMutate: async ({ date, off }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Availability>(key);
      queryClient.setQueryData<Availability>(key, (d) =>
        d && {
          ...d,
          members: d.members.map((row) =>
            row.user.id === me.id
              ? { ...row, offDates: off ? [...row.offDates, date].sort() : row.offDates.filter((x) => x !== date) }
              : row,
          ),
        },
      );
      return { previous };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      toast.error(err);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['plan'] }),
  });

  const offSets = new Map(data.members.map((r) => [r.user.id, new Set(r.offDates)]));
  const freeCount = (day: string) => data.members.filter((r) => !offSets.get(r.user.id)!.has(day)).length;
  const rows = [...data.members].sort((a, b) => (a.user.id === me.id ? -1 : b.user.id === me.id ? 1 : 0));
  const gridCols = { gridTemplateColumns: `150px repeat(${data.days.length}, minmax(22px, 1fr))` };

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[880px] text-[11px]" role="grid" aria-label="Team availability">
        {/* หัวตาราง (วันที่) */}
        <div className="grid items-end gap-[3px] pb-2" style={gridCols} role="row">
          <div className="pb-1 text-[11px] font-semibold text-ink" role="columnheader">
            Member
          </div>
          {data.days.map((day) => {
            const today = day === data.today;
            const weekend = isWeekend(day);
            return (
              <div
                key={day}
                role="columnheader"
                aria-label={formatDate(day)}
                className={cn(
                  'relative flex flex-col items-center rounded-md py-1 leading-tight',
                  today ? 'bg-navy text-white' : weekend ? 'bg-off/60 text-blocked' : 'text-ink',
                )}
              >
                <span className="text-[9px] font-medium">{format(parseISO(day), 'EEEEEE')}</span>
                <span className="text-[12px] font-bold">{Number(day.slice(8))}</span>
                {noteDays.has(day) && (
                  <span className={cn('absolute -bottom-1 size-1.5 rounded-full', today ? 'bg-review' : 'bg-primary')} title="Has a note" />
                )}
              </div>
            );
          })}
        </div>

        {/* แถวของสมาชิกแต่ละคน */}
        {rows.map((row) => {
          const mine = row.user.id === me.id;
          const off = offSets.get(row.user.id)!;
          return (
            <div key={row.user.id} className={cn('grid items-center gap-[3px] py-1', mine && 'rounded-lg bg-primary-50/70')} style={gridCols} role="row">
              <div className="flex min-w-0 items-center gap-2 pr-2" role="rowheader">
                <Avatar user={row.user} size="md" className="size-7 text-[10px]" />
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-ink">
                    {row.user.displayName}
                    {mine && <span className="ml-1 font-normal text-primary">(you)</span>}
                  </p>
                  <p className="text-[10px] text-muted">Off {row.offDates.length} days</p>
                </div>
              </div>
              {data.days.map((day) => {
                const isOff = off.has(day);
                const label = `${row.user.displayName} · ${formatDate(day)} · ${isOff ? 'off' : 'available'}`;
                const cellClass = cn(
                  'flex h-8 items-center justify-center rounded-[5px] border text-[12px] font-bold',
                  isOff ? 'stripes-off border-[#e8bcb2] text-blocked' : 'border-primary-200/70 bg-primary-100',
                );
                return mine ? (
                  <button
                    key={day}
                    type="button"
                    role="gridcell"
                    aria-pressed={isOff}
                    aria-label={`${label}. Click to mark ${isOff ? 'available' : 'off'}.`}
                    title={isOff ? 'Off — click to mark available' : 'Available — click to mark off'}
                    className={cn(cellClass, 'transition-transform hover:scale-110 hover:shadow-sm')}
                    onClick={() => toggle.mutate({ date: day, off: !isOff })}
                  >
                    {isOff && '–'}
                  </button>
                ) : (
                  <div key={day} role="gridcell" aria-label={label} title={label} className={cellClass}>
                    {isOff && '–'}
                  </div>
                );
              })}
            </div>
          );
        })}

        {/* แถวสรุปจำนวนคนที่ว่างในแต่ละวัน (ทุกคนว่าง = สีเข้ม) */}
        <div className="mt-2 grid items-center gap-[3px] border-t border-line pt-3" style={gridCols} role="row">
          <div className="text-[12px] font-bold text-ink" role="rowheader">
            Free together
          </div>
          {data.days.map((day) => {
            const n = freeCount(day);
            const all = total > 0 && n === total;
            return (
              <div
                key={day}
                role="gridcell"
                aria-label={`${formatDate(day)}: ${n} of ${total} free`}
                className={cn(
                  'flex h-7 items-center justify-center rounded-[5px] text-[11px] font-semibold',
                  all ? 'bg-navy text-white' : n * 2 >= total ? 'bg-primary-100 text-ink' : 'text-muted',
                )}
              >
                {n}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
