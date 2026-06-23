import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useReducer, useRef } from 'react';

import { PterodactylClient } from '@/api/client';
import { useAppActive } from '@/hooks/use-app-active';
import type { PanelCredentials } from '@/types/panel';
import type { ProcessState, ResourceStats } from '@/types/pterodactyl';

import { ConsoleConnection } from './connection';
import {
  consoleReducer,
  initialConsoleState,
  type ConsoleLine,
} from './state';

interface UseConsoleConnectionOptions {
  credentials: PanelCredentials;
  serverUuid: string;
  enabled: boolean;
}

export function useConsoleConnection({
  credentials,
  enabled,
  serverUuid,
}: UseConsoleConnectionOptions) {
  const queryClient = useQueryClient();
  const appActive = useAppActive();
  const [state, dispatch] = useReducer(consoleReducer, initialConsoleState);
  const connectionRef = useRef<ConsoleConnection | null>(null);

  const connection = useMemo(
    () =>
      new ConsoleConnection({
        client: new PterodactylClient(credentials),
        panelUrl: credentials.panelUrl,
        apiKey: credentials.apiKey,
        serverUuid,
        callbacks: {
          onPhase: (phase, reconnectAttempt) =>
            dispatch({ type: 'phase', phase, reconnectAttempt }),
          onError: (message) => dispatch({ type: 'error', message }),
          onLine: (line: ConsoleLine) => dispatch({ type: 'append', line }),
          onStatus: (processState: ProcessState) => {
            queryClient.setQueryData<ResourceStats>(
              ['server-resources', credentials.panelUrl, serverUuid],
              (current) =>
                current
                  ? {
                      ...current,
                      state: processState,
                      receivedAt: new Date().toISOString(),
                    }
                  : current,
            );
          },
          onStats: (stats: ResourceStats) => {
            queryClient.setQueryData(
              ['server-resources', credentials.panelUrl, serverUuid],
              stats,
            );
          },
        },
      }),
    [credentials, queryClient, serverUuid],
  );

  useEffect(() => {
    connectionRef.current = connection;
    if (enabled && appActive) connection.start();
    return () => {
      connection.stop();
      if (connectionRef.current === connection) connectionRef.current = null;
    };
  }, [appActive, connection, enabled]);

  return {
    state,
    clear: () => dispatch({ type: 'clear' }),
    reconnect: () => connectionRef.current?.reconnect(),
    sendCommand: (command: string) =>
      connectionRef.current?.sendCommand(command) ?? {
        ok: false,
        reason: 'Console connection unavailable.',
      },
  };
}
