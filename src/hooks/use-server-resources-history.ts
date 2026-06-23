import { useEffect, useState } from 'react';
import { useServerResources } from '@/hooks/use-server-resources';
import type { PanelCredentials } from '@/types/panel';
import type { ServerResources } from '@/types/pterodactyl';


export function useServerResourcesHistory(
  credentials: PanelCredentials | null,
  serverUuid: string,
  pollingEnabled = true,
  maxPoints = 20,
) {
  const query = useServerResources(credentials, serverUuid, pollingEnabled);
  const [history, setHistory] = useState<ServerResources[]>([]);

  useEffect(() => {
}}
// TODO: Complete implementation of src/hooks/use-server-resources-history.ts