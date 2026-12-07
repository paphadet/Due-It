// หน้า Plan: ไทม์ไลน์ของทุกโปรเจกต์ และปฏิทินส่วนตัว
import PageHeader from '../components/layout/PageHeader';
import { ErrorState, Loading } from '../components/ui/States';
import PlanCalendar from '../features/calendar/PlanCalendar';
import ProjectTimeline from '../features/projects/ProjectTimeline';
import { useProjects } from '../features/projects/hooks';

export default function PlanPage() {
  const { data, isLoading, error, refetch } = useProjects();
  return (
    <>
      <PageHeader title="Plan" />
      <div className="space-y-8">
        {isLoading ? <Loading /> : error || !data ? <ErrorState error={error} onRetry={refetch} /> : <ProjectTimeline projects={data.items} />}
        <PlanCalendar />
      </div>
    </>
  );
}
