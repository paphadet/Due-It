import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { toast } from '../../lib/feedback';
import { keys, queryClient } from '../../lib/queryClient';

// หลังตอบคำเชิญ รีเฟรชแจ้งเตือน คำเชิญ รายการโปรเจกต์ และรายชื่อเพื่อนร่วมทีม
const refreshAfterAnswer = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    queryClient.invalidateQueries({ queryKey: keys.myInvitations }),
    queryClient.invalidateQueries({ queryKey: keys.projects }),
    queryClient.invalidateQueries({ queryKey: keys.collaborators }),
  ]);

/** ตอบรับ / ปฏิเสธคำเชิญเข้าทีม ใช้ทั้งในหน้าแจ้งเตือนและหน้าที่เปิดจากลิงก์ในอีเมล */
export function useAnswerInvitation() {
  const navigate = useNavigate();

  const accept = useMutation({
    mutationFn: (invitationId: string) => api.acceptInvitation(invitationId),
    onSuccess: async ({ projectId }) => {
      await refreshAfterAnswer();
      toast.success('You joined the project.');
      navigate(`/projects/${projectId}/dashboard`);
    },
    onError: (err) => {
      toast.error(err);
      refreshAfterAnswer();
    },
  });

  const decline = useMutation({
    mutationFn: (invitationId: string) => api.declineInvitation(invitationId),
    onSuccess: async () => {
      await refreshAfterAnswer();
      toast.info('Invitation declined.');
    },
    onError: (err) => {
      toast.error(err);
      refreshAfterAnswer();
    },
  });

  return { accept, decline, pending: accept.isPending || decline.isPending };
}
