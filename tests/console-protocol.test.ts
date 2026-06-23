import { describe, expect, it } from 'vitest';
import {
import { sanitizeConsoleLine } from '@/features/console/sanitize';
import {

  MAX_CONSOLE_CHARACTERS,
  MAX_CONSOLE_LINES,
  parseWingsMessage,
  parseWingsStats,
} from '@/features/console/protocol';
  consoleReducer,
  initialConsoleState,
} from '@/features/console/state';

describe('Wings protocol', () => {
  it('parses valid messages and rejects malformed args', () => {
    expect(
      parseWingsMessage('{"event":"status","args":["running"]}'),
    ).toEqual({
      ok: true,
      message: { event: 'status', args: ['running'] },
    });
    expect(parseWingsMessage('{"event":"status","args":[1]}').ok).toBe(false);
  });

  it('normalizes live stats', () => {
    const stats = parseWingsStats(
      JSON.stringify({
        state: 'running',
        memory_bytes: 1024,
}}}
// TODO: Complete implementation of tests/console-protocol.test.ts