import { useMemo } from 'react';

import { PterodactylClient } from '@/api/client';
import type { PanelCredentials } from '@/types/panel';

export function usePanelClient(
  credentials: PanelCredentials | null,
): PterodactylClient | null {
  return useMemo(
    () => (credentials ? new PterodactylClient(credentials) : null),
    [credentials],
  );
}
