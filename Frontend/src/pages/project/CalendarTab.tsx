// แท็บ Calendar ของโปรเจกต์: ตารางวันหยุดของทีม และโน้ตของ PM
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Panel } from '../../components/ui/Card';
import { ErrorState, Loading } from '../../components/ui/States';
import AvailabilityGrid from '../../features/calendar/AvailabilityGrid';
import CalendarNotes from '../../features/calendar/CalendarNotes';
import MonthNav from '../../features/calendar/MonthNav';
import { useProjectOutlet } from '../../features/projects/hooks';
import { api } from '../../lib/api';
import { currentMonth, formatMonth } from '../../lib/dates';
import { keys } from '../../lib/queryClient';

export default function CalendarTab() {
  const { project, isPm } = useProjectOutlet();
  const [month, setMonth] = useState(currentMonth);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.availability(project.id, month),
    queryFn: () => api.availability(project.id, month),
    placeholderData: (prev) => prev,
  });

  const everyoneFree =
    data && data.members.length
      ? data.days.filter((day) => data.members.every((r) => !r.offDates.includes(day)))
      : [];

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <MonthNav month={month} onChange={setMonth} />
          <p className="text-[11px] text-muted">Click a day in your own row to mark it off. Every day starts as available.</p>
        </div>
        {isLoading ? <Loading /> : error || !data ? <ErrorState error={error} onRetry={refetch} /> : <AvailabilityGrid projectId={project.id} data={data} />}
      </section>

      {data && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Panel title={`Days when everyone is free · ${formatMonth(data.month)}`}>
            {everyoneFree.length ? (
              <ul className="flex flex-wrap gap-2">
                {everyoneFree.map((day) => (
                  <li key={day} className="rounded-full bg-navy px-3.5 py-1.5 text-[13px] font-bold text-white">
                    {format(parseISO(day), 'EEEEEE d MMM')}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted">There is no day this month when everyone is free.</p>
            )}
          </Panel>

          <Panel title="Legend">
            <ul className="space-y-3 text-[13px] text-ink">
              <li className="flex items-center gap-3">
                <span className="size-6 rounded-[5px] border border-primary-200/70 bg-primary-100" /> On — available
              </li>
              <li className="flex items-center gap-3">
                <span className="stripes-off flex size-6 items-center justify-center rounded-[5px] border border-[#e8bcb2] font-bold text-blocked">–</span>
                Off — unavailable / on leave
              </li>
              <li className="flex items-center gap-3">
                <span className="size-6 rounded-[5px] bg-navy" /> Everyone is free
              </li>
              <li className="flex items-center gap-3">
                <span className="flex size-6 items-center justify-center">
                  <span className="size-1.5 rounded-full bg-primary" />
                </span>
                Day with a note
              </li>
            </ul>
          </Panel>
        </div>
      )}

      {data && <CalendarNotes projectId={project.id} notes={data.notes} isPm={isPm} />}
    </div>
  );
}
