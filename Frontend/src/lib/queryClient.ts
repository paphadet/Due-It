// ตั้งค่า React Query (แคชข้อมูลจาก API) และ key ที่ใช้อ้างอิงข้อมูลแต่ละชุด
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // ลองใหม่เฉพาะ error ฝั่งเซิร์ฟเวอร์ (5xx หรือเชื่อมต่อไม่ได้) ไม่ลองใหม่กับ 4xx
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || (error.status ?? 500) >= 500),
    },
  },
});

/** key ของ query แต่ละแบบ การ invalidate ['project', id] จะรีเฟรชทุกแท็บของโปรเจกต์นั้น */
export const keys = {
  projects: ['projects'] as const,
  project: (id: string) => ['project', id] as const,
  dashboard: (id: string) => ['project', id, 'dashboard'] as const,
  members: (id: string) => ['project', id, 'members'] as const,
  projectInvitations: (id: string) => ['project', id, 'invitations'] as const,
  milestones: (id: string, withTasks = false) => ['project', id, 'milestones', withTasks] as const,
  tasks: (id: string) => ['project', id, 'tasks'] as const,
  projectMeetings: (id: string) => ['project', id, 'meetings'] as const,
  meeting: (id: string, meetingId: string) => ['project', id, 'meetings', meetingId] as const,
  availability: (id: string, month: string) => ['project', id, 'availability', month] as const,
  followUp: ['follow-up'] as const,
  meetings: (scope: string) => ['meetings', scope] as const,
  plan: (month: string) => ['plan', month] as const,
  notifications: (unreadOnly: boolean) => ['notifications', unreadOnly] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  myInvitations: ['invitations'] as const,
  collaborators: ['collaborators'] as const,
};

/** หลังแก้ข้อมูลในโปรเจกต์: รีเฟรชโปรเจกต์นั้น และหน้าที่รวมข้อมูลหลายโปรเจกต์ */
export function invalidateProject(id: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: keys.project(id) }),
    queryClient.invalidateQueries({ queryKey: keys.projects }),
    queryClient.invalidateQueries({ queryKey: keys.followUp }),
    queryClient.invalidateQueries({ queryKey: ['meetings'] }),
    queryClient.invalidateQueries({ queryKey: ['plan'] }),
  ]);
}
