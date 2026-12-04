import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { keys } from '../../lib/queryClient';

/** Unread badge in the sidebar; polls once a minute. */
export function useUnreadCount() {
  return useQuery({
    queryKey: keys.unreadCount,
    queryFn: api.unreadCount,
    refetchInterval: 60_000,
    select: (d) => d.count,
  });
}
