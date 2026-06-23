import {
  MAX_CONSOLE_CHARACTERS,
  MAX_CONSOLE_LINES,
} from './protocol';

export type ConsoleConnectionPhase =
  | 'idle'
  | 'requesting-credentials'
  | 'connecting'
  | 'authenticating'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface ConsoleLine {
  id: number;
  kind: 'console' | 'system' | 'warning' | 'error';
  text: string;
  timestamp: number;
}

export interface ConsoleState {
  phase: ConsoleConnectionPhase;
  error: string | null;
  lines: ConsoleLine[];
}
// TODO: Complete implementation of src/features/console/state.ts