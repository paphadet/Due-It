// หน้า Home: การ์ดสรุป, ปุ่มกรองและการ์ดโปรเจกต์, ไทม์ไลน์ทุกโปรเจกต์ และตารางงานที่ต้องตาม
import { useState } from 'react';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/ui/Button';
import { Chip, StatCard } from '../components/ui/Card';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import { PlusIcon } from '../components/icons';
import FollowUpTable from '../features/tasks/FollowUpTable';
import ProjectCard from '../features/projects/ProjectCard';
import ProjectFormModal from '../features/projects/ProjectFormModal';
import ProjectTimeline from '../features/projects/ProjectTimeline';
import { useProjects } from '../features/projects/hooks';
import type { ProjectCounts, ProjectSummary } from '../types/api';

type FilterKey = 'all' | 'in_progress' | 'attention' | 'not_started' | 'completed';

// ปุ่มกรองโปรเจกต์ด้านบนรายการ
const FILTERS: { key: FilterKey; label: string; count: (c: ProjectCounts) => number; match: (p: ProjectSummary) => boolean }[] = [
  { key: 'all', label: 'All', count: (c) => c.all, match: () => true },
  { key: 'in_progress', label: 'In Progress', count: (c) => c.inProgress, match: (p) => p.status === 'in_progress' },
  {
    key: 'attention',
    label: 'Need Attention',
    count: (c) => c.needAttention,
    match: (p) => p.health === 'at_risk' || p.health === 'delayed',
  },
  { key: 'not_started', label: 'Not Started', count: (c) => c.notStarted, match: (p) => p.status === 'not_started' },
  { key: 'completed', label: 'Completed', count: (c) => c.completed, match: (p) => p.status === 'completed' },
];

export default function HomePage() {
  const { data, isLoading, error, refetch } = useProjects();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [creating, setCreating] = useState(false);

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;

  const { items, counts } = data;
  const active = FILTERS.find((f) => f.key === filter)!;
  const shown = items.filter(active.match);

  return (
    <>
      <PageHeader title="Home" />

      <div className="grid gap-5 sm:grid-cols-3 sm:gap-8">
        <StatCard highlight title="Project Managed" value={counts.all} sub="All Project" />
        <StatCard title="On Track" value={counts.onTrack} sub="Project on track" />
        <StatCard title="Need Attention" value={counts.needAttention} sub={`At risk ${counts.atRisk} / Delayed ${counts.delayed}`} />
      </div>

      <div className="-mx-1 mt-9 flex gap-4 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter projects">
        {FILTERS.map((f) => (
          <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label} ({f.count(counts)})
          </Chip>
        ))}
      </div>

      <div className="mt-6 space-y-5">
        {shown.length ? (
          shown.map((p) => <ProjectCard key={p.id} project={p} />)
        ) : items.length ? (
          <EmptyState title={`No ${active.label.toLowerCase()} projects`}>Try another filter.</EmptyState>
        ) : (
          <EmptyState
            title="Welcome to DueIT"
            action={
              <Button onClick={() => setCreating(true)}>
                <PlusIcon size={18} /> New Project
              </Button>
            }
          >
            Create your first project, or accept an invitation from your notifications.
          </EmptyState>
        )}
      </div>

      <div className="mt-8 space-y-8">
        {items.length > 0 && <ProjectTimeline projects={items} />}
        <FollowUpTable />
      </div>

      <ProjectFormModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
