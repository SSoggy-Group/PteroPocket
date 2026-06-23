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
}}
// TODO: Complete implementation of src/hooks/use-server-pages.ts