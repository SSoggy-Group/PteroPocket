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
}
// TODO: Complete implementation of src/features/console/protocol.ts