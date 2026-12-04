import { Link } from 'react-router-dom';
import { AvatarStack } from '../../components/ui/Avatar';
import ProgressBar from '../../components/ui/ProgressBar';
import { cn } from '../../lib/cn';
import { HEALTH, PROJECT_STATUS } from '../../lib/labels';
import type { ProjectSummary } from '../../types/api';
import ProjectFolder from './ProjectFolder';

function MiniStat({ label, value, danger }: { label: string; value: string | number; danger?: boolean }) {
  return (
    <div className="flex h-[76px] min-w-[112px] flex-1 flex-col items-center justify-center rounded-2xl border border-stroke bg-white px-3">
      <span className="text-base text-body">{label}</span>
      <span className={cn('text-2xl font-semibold', danger ? 'text-danger' : 'text-body')}>{value}</span>
    </div>
  );
}

/** Project summary on Home (Figma: "Stroke Application" card). */
export default function ProjectCard({ project }: { project: ProjectSummary }) {
  const status = project.health ? HEALTH[project.health] : null;
  return (
    <Link
      to={`/projects/${project.id}/dashboard`}
      className="group flex flex-col gap-5 rounded-[40px] bg-surface p-5 transition-shadow hover:shadow-[0_10px_30px_rgb(44_100_175/0.12)] sm:p-6 md:flex-row md:items-center"
    >
      <ProjectFolder label={project.shortName} muted={project.status === 'completed'} className="self-center md:self-auto" />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h3 className="text-2xl font-semibold text-body group-hover:text-primary">{project.name}</h3>
            <p className="mt-0.5 text-base text-body">{project.client || '—'}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold">
              <span className={cn('size-2 rounded-full', status ? status.dot : PROJECT_STATUS[project.status].dot)} />
              <span className={status ? status.text : 'text-muted'}>{status ? status.label : PROJECT_STATUS[project.status].label}</span>
              {project.status === 'in_progress' && (
                <span className="font-normal text-muted">
                  · {project.daysLeft >= 0 ? `${project.daysLeft} days left` : `${-project.daysLeft} days late`}
                </span>
              )}
            </p>
          </div>
          <div className="w-full max-w-[320px] pt-1">
            <p className="mb-1.5 text-right text-[13px] text-body">{project.progress}% of Task Done</p>
            <ProgressBar
              value={project.progress}
              marker={project.status === 'in_progress' ? project.expectedProgress : undefined}
              markerLabel={`Planned: ${project.expectedProgress}%`}
              label={`${project.name} progress`}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <MiniStat label="Open Task" value={project.tasks.open} />
          <MiniStat label="Overdue" value={project.tasks.overdue} danger={project.tasks.overdue > 0} />
          <MiniStat label="Milestone" value={`${project.milestones.done}/${project.milestones.total}`} />
          <div className="ml-1">
            <AvatarStack users={project.members} max={4} />
          </div>
        </div>
      </div>
    </Link>
  );
}
