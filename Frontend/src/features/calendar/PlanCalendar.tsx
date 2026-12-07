import { useMutation, useQuery } from '@tanstack/react-query';
import { eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfWeek } from 'date-fns';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MilestoneStatusBadge, TaskStatusBadge } from '../../components/ui/Badge';
import { Panel } from '../../components/ui/Card';
import { ErrorState, Loading } from '../../components/ui/States';
import { LinkIcon } from '../../components/icons';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { currentMonth, formatRange, formatTime, formatTimeRange } from '../../lib/dates';
import { toast } from '../../lib/feedback';
import { TASK_STATUS } from '../../lib/labels';
import { keys, queryClient } from '../../lib/queryClient';
import type { CalendarEvent, PlanCalendar as PlanData } from '../../types/api';
import MonthNav from './MonthNav';

type TaskEvent = Extract<CalendarEvent, { type: 'task' }>;
type MilestoneEvent = Extract<CalendarEvent, { type: 'milestone' }>;
type MeetingEvent = Extract<CalendarEvent, { type: 'meeting' }>;

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// event ทั้งหมดที่อยู่ในวันนั้น (task, milestone, ประชุม)
function eventsOn(data: PlanData, day: string) {
  const meetings = data.events
    .filter((e): e is MeetingEvent => e.type === 'meeting' && e.date === day)
    .sort((a, b) => a.start.localeCompare(b.start));
  const tasks = data.events.filter((e): e is TaskEvent => e.type === 'task' && e.start === day);
  const milestones = data.events.filter((e): e is MilestoneEvent => e.type === 'milestone' && e.start <= day && e.end >= day);
  const offIn = data.offDays.filter((o) => o.date === day).map((o) => o.project);
  return { meetings, tasks, milestones, offIn };
}

/** ปฏิทินรายเดือนส่วนตัว รวมทุกโปรเจกต์ (หน้า Plan) */
export default function PlanCalendar() {
  const [month, setMonth] = useState(currentMonth);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.plan(month),
    queryFn: () => api.planCalendar(month),
    placeholderData: (prev) => prev,
  });
  const [selected, setSelected] = useState<string | null>(null);

  // ถ้าเป็นเดือนปัจจุบันให้เลือกวันนี้ ไม่งั้นเลือกวันที่ 1
  useEffect(() => {
    if (!data || data.month !== month) return;
    setSelected((prev) => (prev && prev.startsWith(month) ? prev : data.today.startsWith(month) ? data.today : `${month}-01`));
  }, [data, month]);

  const monthStart = parseISO(`${month}-01`);
  const cells = eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 1 }),
  }).map((d) => format(d, 'yyyy-MM-dd'));

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_290px]">
      <section className="card px-4 py-5 sm:px-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <MonthNav month={month} onChange={setMonth} />
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-body">
            <li className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-primary-100 ring-1 ring-primary-200" /> Meeting
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-progress-bg ring-1 ring-progress/30" /> My task due
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-review-bg ring-1 ring-review/40" /> Milestone
            </li>
            <li className="flex items-center gap-1.5">
              <span className="stripes-off size-2.5 rounded-sm ring-1 ring-[#e8bcb2]" /> My day off
            </li>
          </ul>
        </div>

        {isLoading ? (
          <Loading />
        ) : error || !data ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <div className="overflow-x-auto">
            <div className="grid min-w-[540px] grid-cols-7 gap-1">
              {WEEKDAYS.map((d) => (
                <div key={d} className="pb-1 text-center text-[11px] font-semibold text-muted">
                  {d}
                </div>
              ))}
              {cells.map((day) => {
                const inMonth = day.startsWith(month);
                if (!inMonth) return <div key={day} className="min-h-[108px] rounded-xl bg-surface/50" aria-hidden="true" />;
                const { meetings, tasks, milestones, offIn } = eventsOn(data, day);
                const edges = milestones.filter((m) => m.start === day || m.end === day);
                const chips: { key: string; cls: string; text: string; done?: boolean }[] = [
                  ...meetings.map((m) => ({ key: m.id, cls: 'bg-primary-100 text-navy', text: `${formatTime(m.start)} ${m.title}` })),
                  ...tasks.map((t) => ({ key: t.id, cls: 'bg-progress-bg text-progress', text: t.title, done: t.status === 'done' })),
                  ...edges.map((m) => ({
                    key: `${m.id}-${day}`,
                    cls: 'bg-review-bg text-[#8a6418]',
                    text: `${m.end === day ? 'Due' : 'Start'} · ${m.title}`,
                  })),
                ];
                const today = day === data.today;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelected(day)}
                    aria-pressed={selected === day}
                    aria-label={`${format(parseISO(day), 'EEEE d MMMM yyyy')}: ${chips.length} items${offIn.length ? ', day off' : ''}`}
                    className={cn(
                      'flex min-h-[108px] flex-col rounded-xl border p-1.5 text-left transition-colors',
                      offIn.length ? 'stripes-off border-[#e8bcb2]' : 'border-line bg-white hover:bg-surface',
                      selected === day && 'ring-2 ring-primary ring-offset-1',
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          'flex size-6 items-center justify-center rounded-full text-[12px] font-bold',
                          today ? 'bg-navy text-white' : 'text-ink',
                        )}
                      >
                        {Number(day.slice(8))}
                      </span>
                      {offIn.length > 0 && (
                        <span className="truncate rounded bg-white/80 px-1 text-[9px] font-bold text-blocked">
                          Off{offIn.length < data.projects.length ? ` · ${offIn.map((p) => p?.shortName).join(', ')}` : ''}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-0.5">
                      {chips.slice(0, 3).map((c) => (
                        <li key={c.key} className={cn('truncate rounded px-1.5 py-0.5 text-[10px] font-semibold', c.cls, c.done && 'line-through opacity-70')}>
                          {c.text}
                        </li>
                      ))}
                      {chips.length > 3 && <li className="px-1.5 text-[10px] font-semibold text-muted">+{chips.length - 3} more</li>}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {data && selected && selected.startsWith(data.month) && <DayPanel data={data} day={selected} />}
    </div>
  );
}

// แผงแสดงรายการของวันที่เลือก
function DayPanel({ data, day }: { data: PlanData; day: string }) {
  const { meetings, tasks, milestones, offIn } = eventsOn(data, day);
  const offIds = new Set(offIn.map((p) => p?.id));

  const setOff = useMutation({
    mutationFn: ({ projectId, off }: { projectId: string; off: boolean }) => api.setDayOff(projectId, day, off),
    onSuccess: (_d, { projectId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['plan'] }),
        queryClient.invalidateQueries({ queryKey: ['project', projectId, 'availability'] }),
      ]),
    onError: toast.error,
  });

  const allOff = data.projects.length > 0 && data.projects.every((p) => offIds.has(p.id));

  return (
    <Panel title={format(parseISO(day), 'EEEE d MMMM yyyy')} className="xl:sticky xl:top-6">
      <section>
        <h3 className="mb-2 text-[12px] font-bold text-navy">My availability</h3>
        {data.projects.length ? (
          <>
            <ul className="space-y-1.5">
              {data.projects.map((p) => {
                const off = offIds.has(p.id);
                return (
                  <li key={p.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-[13px]">
                      <span className="min-w-0 truncate font-medium text-ink" title={p.name}>
                        {p.shortName}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={cn('text-[11px] font-semibold', off ? 'text-blocked' : 'text-done')}>{off ? 'Off' : 'Available'}</span>
                        <input
                          type="checkbox"
                          role="switch"
                          className="size-4 accent-blocked"
                          checked={off}
                          disabled={setOff.isPending}
                          onChange={(e) => setOff.mutate({ projectId: p.id, off: e.target.checked })}
                          aria-label={`Off in ${p.name}`}
                        />
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {data.projects.length > 1 && (
              <button
                type="button"
                className="mt-2 text-[12px] font-semibold text-primary hover:underline disabled:opacity-50"
                disabled={setOff.isPending}
                onClick={async () => {
                  for (const p of data.projects) {
                    if (offIds.has(p.id) === !allOff) continue;
                    await setOff.mutateAsync({ projectId: p.id, off: !allOff });
                  }
                }}
              >
                {allOff ? 'Mark available in all projects' : 'Mark off in all projects'}
              </button>
            )}
          </>
        ) : (
          <p className="text-[12px] text-muted">Join a running project to set your days off.</p>
        )}
      </section>

      <section className="mt-5">
        <h3 className="mb-2 text-[12px] font-bold text-navy">Meetings</h3>
        {meetings.length ? (
          <ul className="space-y-2">
            {meetings.map((m) => (
              <li key={m.id} className="rounded-lg border border-line px-3 py-2">
                <p className="text-[13px] font-semibold text-ink">{m.title}</p>
                <p className="text-[11px] text-muted">
                  {formatTimeRange(m.start, m.end)} · {m.project?.shortName}
                  {m.location && ` · ${m.location}`}
                </p>
                <div className="mt-1 flex gap-3 text-[11px] font-semibold">
                  {m.link && (
                    <a href={m.link} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                      <LinkIcon size={12} /> Join
                    </a>
                  )}
                  {m.project && (
                    <Link to={`/projects/${m.project.id}/minutes?meeting=${m.id}`} className="text-primary hover:underline">
                      Minutes
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-muted">No meetings.</p>
        )}
      </section>

      <section className="mt-5">
        <h3 className="mb-2 text-[12px] font-bold text-navy">My tasks due</h3>
        {tasks.length ? (
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/projects/${t.project?.id}/tasks?task=${t.id}`}
                  className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 hover:bg-surface"
                >
                  <span className={cn('size-2 shrink-0 rounded-full', TASK_STATUS[t.status].dot)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{t.title}</span>
                    <span className="text-[11px] text-muted">{t.project?.shortName}</span>
                  </span>
                  <TaskStatusBadge status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-muted">Nothing due.</p>
        )}
      </section>

      <section className="mt-5">
        <h3 className="mb-2 text-[12px] font-bold text-navy">Milestones in progress</h3>
        {milestones.length ? (
          <ul className="space-y-2">
            {milestones.map((m) => (
              <li key={m.id}>
                <Link
                  to={`/projects/${m.project?.id}/milestones`}
                  className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 hover:bg-surface"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{m.title}</span>
                    <span className="text-[11px] text-muted">
                      {m.project?.shortName} · {formatRange(m.start, m.end)}
                    </span>
                  </span>
                  <MilestoneStatusBadge status={m.status} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-muted">None.</p>
        )}
      </section>
    </Panel>
  );
}
