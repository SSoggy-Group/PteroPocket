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
}}
// TODO: Complete implementation of src/features/console/use-console-connection.ts