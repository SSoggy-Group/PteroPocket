import { useMemo } from 'react';

import { PterodactylClient } from '@/api/client';
import type { PanelCredentials } from '@/types/panel';

export function usePanelClient(
// TODO: Implement remaining logic for src/hooks/use-panel-client.ts