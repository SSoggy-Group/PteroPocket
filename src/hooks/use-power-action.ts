import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendPowerSignal } from '@/api/pterodactyl';
import { usePanelClient } from '@/hooks/use-panel-client';
import type { PanelCredentials } from '@/types/panel';
import type { PowerSignal } from '@/types/pterodactyl';


export function usePowerAction(
  credentials: PanelCredentials | null,
  serverUuid: string,
) {
  const client = usePanelClient(credentials);
  const queryClient = useQueryClient();
}
// TODO: Complete implementation of src/hooks/use-power-action.ts