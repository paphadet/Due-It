import { Panel } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/States';
import Timeline from '../../components/ui/Timeline';
import { cn } from '../../lib/cn';
import { todayISO } from '../../lib/dates';
import { HEALTH, PROJECT_STATUS, projectDot } from '../../lib/labels';
import type { ProjectSummary } from '../../types/api';

/** ไทม์ไลน์ของทุกโปรเจกต์ (หน้า Home และ Plan) */
export default function ProjectTimeline({ projects, today = todayISO() }: { projects: ProjectSummary[]; today?: string }) {
  const rows = [...projects]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((p) => ({
      id: p.id,
      label: (
        <span className="flex items-start gap-2">
          <span className={cn('mt-[5px] size-2 shrink-0 rounded-full', projectDot(p))} />
          <span>{p.name}</span>
        </span>
      ),
      start: p.startDate,
      end: p.endDate,
      barClassName: 'border border-primary-200 bg-primary-100',
      progress: p.progress,
      progressClassName: 'bg-navy',
      href: `/projects/${p.id}/dashboard`,
      title: `${p.name} · ${p.progress}% done · ${p.health ? HEALTH[p.health].label : PROJECT_STATUS[p.status].label}`,
    }));

  return (
    <Panel title="Timeline all projects" aside="Light bar = project duration · Dark = completed work" flush>
      {rows.length ? (
        <div className="overflow-hidden rounded-b-2xl border-t border-line">
          <Timeline rows={rows} firstColumn="Project" today={today} />
        </div>
      ) : (
        <div className="px-5 pb-5">
          <EmptyState title="No projects yet">Projects you create or join will appear on the timeline.</EmptyState>
        </div>
      )}
    </Panel>
  );
}
