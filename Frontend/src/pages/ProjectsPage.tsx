// หน้า Projects: แสดงโปรเจกต์ทั้งหมดเป็นรูปแฟ้ม และสร้างโปรเจกต์ใหม่
import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/ui/Button';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import ProjectFolder from '../features/projects/ProjectFolder';
import ProjectFormModal from '../features/projects/ProjectFormModal';
import { useProjects } from '../features/projects/hooks';
import type { ProjectSummary } from '../types/api';

// แฟ้มของโปรเจกต์หนึ่ง กดแล้วเข้าไปที่ Dashboard ของโปรเจกต์
function FolderLink({ project }: { project: ProjectSummary }) {
  return (
    <Link
      to={`/projects/${project.id}/dashboard`}
      className="group flex flex-col items-center gap-3 rounded-2xl p-2 transition-transform hover:-translate-y-1"
      title={project.name}
    >
      <ProjectFolder label={project.shortName} muted={project.status === 'completed'} />
      <span className="line-clamp-2 max-w-[160px] text-center text-[13px] font-medium text-body group-hover:text-primary">
        {project.name}
      </span>
    </Link>
  );
}

export default function ProjectsPage() {
  const { data, isLoading, error, refetch } = useProjects();
  const [creating, setCreating] = useState(false);

  const items = data?.items ?? [];
  const running = items.filter((p) => p.status !== 'completed');
  const completed = items.filter((p) => p.status === 'completed');

  return (
    <>
      <PageHeader
        title="Projects"
        actions={
          <Button size="lg" className="text-xl" onClick={() => setCreating(true)}>
            + New Project
          </Button>
        }
      />

      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !items.length ? (
        <EmptyState title="No projects yet" action={<Button onClick={() => setCreating(true)}>+ New Project</Button>}>
          Projects you create, or join through an invitation, appear here.
        </EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-6 gap-y-8">
            {running.map((p) => (
              <FolderLink key={p.id} project={p} />
            ))}
          </div>
          {completed.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-4 text-lg font-semibold text-body">Completed</h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-6 gap-y-8 opacity-80">
                {completed.map((p) => (
                  <FolderLink key={p.id} project={p} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <ProjectFormModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
