import { useQuery } from '@tanstack/react-query';

import { getServerResources } from '@/api/pterodactyl';
import { useAppActive } from '@/hooks/use-app-active';
import { usePanelClient } from '@/hooks/use-panel-client';
import type { PanelCredentials } from '@/types/panel';

export function useServerResources(
  credentials: PanelCredentials | null,
  serverUuid: string,
  pollingEnabled = true,
) {
  const client = usePanelClient(credentials);
  const appActive = useAppActive();

  return useQuery({
    queryKey: ['server-resources', credentials?.panelUrl, serverUuid],
    queryFn: () => {
      if (!client) throw new Error('Panel client unavailable.');
      return getServerResources(client, serverUuid);
    },
    enabled: client !== null && serverUuid.length > 0,
    refetchInterval: appActive && pollingEnabled ? 20_000 : false,
    refetchIntervalInBackground: false,
    retry: 1,
  });
}
