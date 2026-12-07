import { useMutation } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { toast } from '../../lib/feedback';
import { invalidateProject, keys, queryClient } from '../../lib/queryClient';
import type { Task, TaskStatus } from '../../types/api';

/** ย้าย task ไปคอลัมน์อื่นบนหน้าจอทันที แล้วค่อยบันทึกไปที่เซิร์ฟเวอร์ (ถ้าพลาดจะย้ายกลับที่เดิม) */
export function useMoveTask(projectId: string) {
  const key = keys.tasks(projectId);
  return useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) => api.updateTask(projectId, taskId, { status }),
    onMutate: async ({ taskId, status }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Task[]>(key);
      queryClient.setQueryData<Task[]>(key, (tasks) =>
        tasks?.map((t) => (t.id === taskId ? { ...t, status, position: Number.MAX_SAFE_INTEGER } : t)),
      );
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error(err);
    },
    onSettled: () => invalidateProject(projectId),
  });
}
