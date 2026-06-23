import { describe, expect, it } from 'vitest';

import {
  MAX_CONSOLE_CHARACTERS,
  MAX_CONSOLE_LINES,
  parseWingsMessage,
  parseWingsStats,
} from '@/features/console/protocol';
import { sanitizeConsoleLine } from '@/features/console/sanitize';
import {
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
        cpu_absolute: 12.5,
        disk_bytes: 2048,
        network: { rx_bytes: 300, tx_bytes: 400 },
        uptime: 60_000,
      }),
      '2026-06-22T12:00:00Z',
    );

    expect(stats).toMatchObject({
      state: 'running',
      memoryBytes: 1024,
      cpuAbsolutePercent: 12.5,
      diskBytes: 2048,
      networkRxBytes: 300,
      networkTxBytes: 400,
      uptimeMs: 60_000,
    });
  });
});

describe('console safety', () => {
  it('strips terminal controls and secrets', () => {
    expect(
      sanitizeConsoleLine(
        '\u001b[31mptlc_secret eyJheader123.payload123.signature123\u001b[0m',
        ['ptlc_secret'],
      ),
    ).toBe('[REDACTED] [REDACTED_JWT]');
  });

  it('bounds line count and total character memory', () => {
    let state = initialConsoleState;
    for (let index = 0; index < MAX_CONSOLE_LINES + 10; index += 1) {
      state = consoleReducer(state, {
        type: 'append',
        line: {
          id: index,
          kind: 'console',
          text: 'x'.repeat(4_000),
          timestamp: index,
        },
      });
    }

    expect(state.lines.length).toBeLessThanOrEqual(MAX_CONSOLE_LINES);
    expect(
      state.lines.reduce((total, line) => total + line.text.length, 0),
    ).toBeLessThanOrEqual(MAX_CONSOLE_CHARACTERS);
    expect(state.lines.at(-1)?.id).toBe(MAX_CONSOLE_LINES + 9);
  });
});
