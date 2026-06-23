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
    if (query.data) {
      setHistory((prev) => {
        // Only add if it's new data (check by receivedAt or by deep equality of stats we care about, but usually it updates every tick).
        const last = prev[prev.length - 1];
        if (last && last.uptimeMs === query.data.uptimeMs && last.cpuAbsolutePercent === query.data.cpuAbsolutePercent) {
            return prev; // Not genuinely new data
        }
        const next = [...prev, query.data];
        if (next.length > maxPoints) {
          return next.slice(next.length - maxPoints);
        }
        return next;
      });
    }
  }, [query.data, maxPoints]);

  // If query errors out heavily or we change servers, we might want to clear history, but since hook is re-mounted per server, it's fine.

  return {
    ...query,
    history,
  };
}
