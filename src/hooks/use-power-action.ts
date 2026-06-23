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

  return useMutation({
    mutationFn: async (signal: PowerSignal) => {
      if (!client) throw new Error('Panel client unavailable.');
      await sendPowerSignal(client, serverUuid, signal);
      return signal;
    },
    retry: false,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['server-resources', credentials?.panelUrl, serverUuid],
      });
    },
  });
}
