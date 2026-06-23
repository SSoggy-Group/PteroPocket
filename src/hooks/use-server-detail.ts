import { useQuery } from '@tanstack/react-query';

import { getServerDetails } from '@/api/pterodactyl';
import { usePanelClient } from '@/hooks/use-panel-client';
import type { PanelCredentials } from '@/types/panel';

export function useServerDetail(
  credentials: PanelCredentials | null,
  serverUuid: string,
) {
  const client = usePanelClient(credentials);

  return useQuery({
    queryKey: ['server', credentials?.panelUrl, serverUuid],
    queryFn: () => {
      if (!client) throw new Error('Panel client unavailable.');
      return getServerDetails(client, serverUuid);
    },
    enabled: client !== null && serverUuid.length > 0,
    staleTime: 30_000,
  });
}
