import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { keys } from '../../lib/queryClient';

/** จำนวนแจ้งเตือนที่ยังไม่อ่าน (ตัวเลขใน sidebar) ดึงใหม่ทุก 1 นาที */
export function useUnreadCount() {
  return useQuery({
    queryKey: keys.unreadCount,
    queryFn: api.unreadCount,
    refetchInterval: 60_000,
    select: (d) => d.count,
  });
}
