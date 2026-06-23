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
}
// TODO: Complete implementation of src/hooks/use-server-resources.ts