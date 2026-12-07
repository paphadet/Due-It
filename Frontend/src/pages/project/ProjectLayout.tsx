// โครงหน้าของโปรเจกต์: หัวเพจ, ปุ่มทีม/แก้ไข/ลบ และแท็บ Dashboard, Milestone, Task, Minutes, Calendar
import { useMutation } from '@tanstack/react-query';
import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/layout/PageHeader';
import { AvatarStack } from '../../components/ui/Avatar';
import { buttonClass } from '../../components/ui/Button';
import Menu, { type MenuItem } from '../../components/ui/Menu';
import { EmptyState, ErrorState, Loading } from '../../components/ui/States';
import { CheckIcon, EditIcon, TrashIcon, UsersIcon } from '../../components/icons';
import { useUser } from '../../features/auth/AuthContext';
import { useProject, type ProjectOutlet } from '../../features/projects/hooks';
import MembersModal from '../../features/projects/MembersModal';
import ProjectFormModal from '../../features/projects/ProjectFormModal';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDate, localDate } from '../../lib/dates';
import { confirm, toast } from '../../lib/feedback';
import { invalidateProject, keys, queryClient } from '../../lib/queryClient';

// แท็บของหน้าโปรเจกต์
const TABS = [
  { to: 'dashboard', label: 'Dashboard', subtitle: 'Project Dashboard' },
  { to: 'milestones', label: 'Milestone / Gantt', subtitle: 'Project Milestone' },
  { to: 'tasks', label: 'Task', subtitle: 'Project Task' },
  { to: 'minutes', label: 'Meeting Minutes', subtitle: 'Project Meeting Minutes' },
  { to: 'calendar', label: 'Calendar', subtitle: 'Project Calendar' },
];

export default function ProjectLayout() {
  const { projectId = '' } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const me = useUser();
  const { data: project, isLoading, error, refetch } = useProject(projectId);
  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);
  const [teamOpen, setTeamOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  const complete = useMutation({
    mutationFn: (completed: boolean) => api.updateProject(projectId, { completed }),
    onSuccess: (p) => {
      toast.success(p.completedAt ? 'Project marked as completed.' : 'Project reopened.');
      return invalidateProject(projectId);
    },
    onError: toast.error,
  });

  const remove = useMutation({
    mutationFn: () => api.deleteProject(projectId),
    onSuccess: async () => {
      toast.success('Project deleted.');
      queryClient.removeQueries({ queryKey: keys.project(projectId) });
      await queryClient.invalidateQueries({ queryKey: keys.projects });
      navigate('/projects', { replace: true });
    },
    onError: toast.error,
  });

  const leave = useMutation({
    mutationFn: () => api.removeMember(projectId, me.id),
    onSuccess: async () => {
      toast.success('You left the project.');
      queryClient.removeQueries({ queryKey: keys.project(projectId) });
      await queryClient.invalidateQueries({ queryKey: keys.projects });
      navigate('/projects', { replace: true });
    },
    onError: toast.error,
  });

  if (isLoading) return <Loading />;
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState
        title="Project not found"
        action={
          <Link to="/projects" className={buttonClass({ variant: 'outline', size: 'sm' })}>
            Back to projects
          </Link>
        }
      >
        It may have been deleted, or you are not a member of it.
      </EmptyState>
    );
  }
  if (error || !project) return <ErrorState error={error} onRetry={refetch} />;

  const isPm = project.myRole === 'pm';
  const current = TABS.find((t) => pathname.includes(`/${t.to}`)) ?? TABS[0];

  const menu: MenuItem[] = isPm
    ? [
        { label: 'Edit project', icon: <EditIcon size={16} />, onSelect: () => setEditing(true) },
        {
          label: project.completedAt ? 'Reopen project' : 'Mark as completed',
          icon: <CheckIcon size={16} />,
          onSelect: () => complete.mutate(!project.completedAt),
        },
        {
          label: 'Delete project',
          icon: <TrashIcon size={16} />,
          danger: true,
          onSelect: async () => {
            const ok = await confirm({
              title: `Delete ${project.name}?`,
              message: 'All milestones, tasks, meetings and calendar data in this project will be deleted. This cannot be undone.',
              confirmLabel: 'Delete project',
              danger: true,
            });
            if (ok) remove.mutate();
          },
        },
      ]
    : [
        {
          label: 'Leave project',
          danger: true,
          onSelect: async () => {
            const ok = await confirm({
              title: 'Leave this project?',
              message: 'You will lose access to this project. Your open tasks will become unassigned.',
              confirmLabel: 'Leave project',
              danger: true,
            });
            if (ok) leave.mutate();
          },
        },
      ];

  const outlet: ProjectOutlet = { project, isPm, actionSlot };

  return (
    <>
      <PageHeader
        title={project.name}
        subtitle={current.subtitle}
        documentTitle={`${project.name} · ${current.label}`}
        className="mb-6"
        actions={
          <>
            <div ref={setActionSlot} className="contents" />
            <button
              type="button"
              onClick={() => setTeamOpen(true)}
              className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pr-3 pl-1 text-[13px] font-semibold text-navy transition-colors hover:bg-surface"
              title="Team"
            >
              <AvatarStack users={project.members} max={4} size="sm" />
              <UsersIcon size={16} />
              <span className="hidden sm:inline">Team</span>
            </button>
            <Menu items={menu} label="Project actions" />
          </>
        }
      />

      {project.completedAt && (
        <p className="mb-5 rounded-xl bg-done-bg px-4 py-2.5 text-[13px] font-medium text-done">
          This project was marked as completed on {formatDate(localDate(project.completedAt))}.
        </p>
      )}

      <nav className="-mx-1 mb-8 flex gap-3 overflow-x-auto px-1 pb-1 sm:gap-4" aria-label="Project sections">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              cn(
                'flex h-[42px] shrink-0 items-center rounded-full border-2 border-primary px-5 text-lg whitespace-nowrap transition-colors sm:text-xl',
                isActive ? 'bg-primary text-white' : 'bg-white text-primary hover:bg-primary-50',
              )
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <Suspense fallback={<Loading />}>
        <Outlet context={outlet} />
      </Suspense>

      <MembersModal open={teamOpen} onClose={() => setTeamOpen(false)} project={project} isPm={isPm} />
      {isPm && <ProjectFormModal open={editing} onClose={() => setEditing(false)} project={project} />}
    </>
  );
}
