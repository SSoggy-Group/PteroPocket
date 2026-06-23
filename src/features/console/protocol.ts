import type { ProcessState, ResourceStats } from '@/types/pterodactyl';

export const MAX_WEBSOCKET_MESSAGE_LENGTH = 128 * 1024;
export const MAX_CONSOLE_LINE_LENGTH = 8 * 1024;
export const MAX_CONSOLE_LINES = 500;
export const MAX_CONSOLE_CHARACTERS = 1_000_000;

export interface WingsMessage {
  event: string;
  args: string[];
}

export type WingsMessageParseResult =
  | { ok: true; message: WingsMessage }
  | { ok: false; reason: string };

export function parseWingsMessage(data: unknown): WingsMessageParseResult {
  if (typeof data !== 'string') {
    return { ok: false, reason: 'Ignored non-text WebSocket message.' };
  }
  if (data.length > MAX_WEBSOCKET_MESSAGE_LENGTH) {
    return { ok: false, reason: 'Ignored oversized WebSocket message.' };
  }

  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return { ok: false, reason: 'Ignored malformed WebSocket JSON.' };
  }

  if (!isRecord(value) || typeof value.event !== 'string') {
    return { ok: false, reason: 'Ignored malformed WebSocket event.' };
  }
  if (
    value.args !== undefined &&
    (!Array.isArray(value.args) ||
      value.args.some((argument) => typeof argument !== 'string'))
  ) {
    return { ok: false, reason: 'Ignored malformed WebSocket arguments.' };
  }

  return {
    ok: true,
    message: {
      event: value.event,
      args: (value.args as string[] | undefined) ?? [],
    },
  };
}

export function encodeWingsMessage(event: string, args: string[] = []): string {
  return JSON.stringify({ event, args });
}

export function parseWingsStats(
  input: string | undefined,
  receivedAt = new Date().toISOString(),
): ResourceStats | null {
  if (!input || input.length > MAX_WEBSOCKET_MESSAGE_LENGTH) return null;

  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;

  const network = isRecord(value.network) ? value.network : {};
  const state = normalizeProcessState(value.state);
  return {
    state,
    isSuspended: false,
    memoryBytes: finiteNonNegative(value.memory_bytes),
    cpuAbsolutePercent: finiteNonNegative(value.cpu_absolute),
    diskBytes: finiteNonNegative(value.disk_bytes),
    networkRxBytes: finiteNonNegative(network.rx_bytes),
    networkTxBytes: finiteNonNegative(network.tx_bytes),
    uptimeMs: finiteNonNegative(value.uptime),
    receivedAt,
  };
}

export function normalizeProcessState(value: unknown): ProcessState {
  if (value === 'running' || value === 'starting' || value === 'stopping') {
    return value;
  }
  return 'offline';
}

function finiteNonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
