import { Panel } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/States';
import Timeline from '../../components/ui/Timeline';
import { cn } from '../../lib/cn';
import { formatRange, todayISO } from '../../lib/dates';
import { MILESTONE_STATUS, MILESTONE_STATUS_ORDER } from '../../lib/labels';
import type { Milestone } from '../../types/api';

/** คำอธิบายสีของสถานะใน Gantt chart */
export function GanttLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-[11px] text-body">
      {MILESTONE_STATUS_ORDER.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn('h-2.5 w-5 rounded-[3px]', MILESTONE_STATUS[s].bar)} />
          {MILESTONE_STATUS[s].label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="h-3.5 w-[1.5px] bg-[#c08a2c]" />
        Today
      </li>
    </ul>
  );
}

/** Gantt chart ของ milestone (ใช้ในแท็บ Milestone / Gantt และแท็บ Task) */
export default function GanttChart({ milestones }: { milestones: Milestone[] }) {
  const rows = milestones.map((m) => ({
    id: m.id,
    label: m.name,
    sub: formatRange(m.startDate, m.endDate),
    start: m.startDate,
    end: m.endDate,
    barClassName: MILESTONE_STATUS[m.status].bar,
    title: `${m.name} · ${MILESTONE_STATUS[m.status].label} · ${m.progress}% of tasks done`,
  }));

  return (
    <Panel title="Gantt Chart" aside="Generated from the start/end dates in the table · Bar colour = current status" flush>
      {rows.length ? (
        <>
          <div className="border-t border-line">
            <Timeline rows={rows} firstColumn="Milestone" today={todayISO()} monthFormat="MMMM yyyy" minWidth={720} />
          </div>
          <div className="border-t border-line">
            <GanttLegend />
          </div>
        </>
      ) : (
        <div className="px-5 pb-5">
          <EmptyState title="No milestones to chart">Add milestones with start and end dates to see them here.</EmptyState>
        </div>
      )}
    </Panel>
  );
}
