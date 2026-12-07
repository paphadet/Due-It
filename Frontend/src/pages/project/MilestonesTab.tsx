// แท็บ Milestone / Gantt: Gantt chart, ฟอร์มเพิ่ม milestone และตาราง milestone
import { useQuery } from '@tanstack/react-query';
import { ErrorState, Loading } from '../../components/ui/States';
import AddMilestoneForm from '../../features/milestones/AddMilestoneForm';
import GanttChart from '../../features/milestones/GanttChart';
import MilestoneTable from '../../features/milestones/MilestoneTable';
import { useProjectOutlet } from '../../features/projects/hooks';
import { api } from '../../lib/api';
import { keys } from '../../lib/queryClient';

export default function MilestonesTab() {
  const { project, isPm } = useProjectOutlet();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.milestones(project.id, true),
    queryFn: () => api.milestones(project.id, true),
  });

  return (
    <div className="space-y-6">
      {isPm && <AddMilestoneForm project={project} />}
      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          <MilestoneTable project={project} isPm={isPm} milestones={data} />
          <GanttChart milestones={data} />
        </>
      )}
    </div>
  );
}
