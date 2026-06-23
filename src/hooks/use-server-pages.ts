import { useInfiniteQuery } from '@tanstack/react-query';

import { getServers } from '@/api/pterodactyl';
import { usePanelClient } from '@/hooks/use-panel-client';
import type { PanelCredentials } from '@/types/panel';

export function useServerPages(
  credentials: PanelCredentials | null,
  search: string,
) {
  const client = usePanelClient(credentials);

  return useInfiniteQuery({
    queryKey: ['servers', credentials?.panelUrl, search],
    queryFn: ({ pageParam }) => {
      if (!client) throw new Error('Panel client unavailable.');
      return getServers(client, {
        page: pageParam,
        perPage: 50,
        search,
      });
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.currentPage < lastPage.totalPages
        ? lastPage.currentPage + 1
        : undefined,
    enabled: client !== null,
  });
}
