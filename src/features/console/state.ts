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
  reconnectAttempt: number;
}

export type ConsoleAction =
  | { type: 'phase'; phase: ConsoleConnectionPhase; reconnectAttempt?: number }
  | { type: 'error'; message: string }
  | { type: 'append'; line: ConsoleLine }
  | { type: 'clear' };

export const initialConsoleState: ConsoleState = {
  phase: 'idle',
  error: null,
  lines: [],
  reconnectAttempt: 0,
};

export function consoleReducer(
  state: ConsoleState,
  action: ConsoleAction,
): ConsoleState {
  switch (action.type) {
    case 'phase':
      return {
        ...state,
        error: action.phase === 'connected' ? null : state.error,
        phase: action.phase,
        reconnectAttempt: action.reconnectAttempt ?? state.reconnectAttempt,
      };
    case 'error':
      return { ...state, error: action.message, phase: 'error' };
    case 'clear':
      return { ...state, lines: [] };
    case 'append': {
      const lines = [...state.lines, action.line].slice(-MAX_CONSOLE_LINES);
      let characterCount = lines.reduce(
        (total, line) => total + line.text.length,
        0,
      );
      while (lines.length > 1 && characterCount > MAX_CONSOLE_CHARACTERS) {
        characterCount -= lines[0]?.text.length ?? 0;
        lines.shift();
      }
      return { ...state, lines };
    }
  }
}
