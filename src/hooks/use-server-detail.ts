import { useQuery } from '@tanstack/react-query';
import { getServerDetails } from '@/api/pterodactyl';
import { usePanelClient } from '@/hooks/use-panel-client';
import type { PanelCredentials } from '@/types/panel';


export function useServerDetail(
  credentials: PanelCredentials | null,
  serverUuid: string,
) {
}
// TODO: Complete implementation of src/hooks/use-server-detail.ts