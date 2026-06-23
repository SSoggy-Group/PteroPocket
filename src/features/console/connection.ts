import { PterodactylClient } from '@/api/client';
import { apiErrorMessage } from '@/api/errors';
import { getWebSocketCredentials } from '@/api/pterodactyl';
import type { ProcessState, ResourceStats } from '@/types/pterodactyl';
import { redactSensitive } from '@/utils/redact';
import {
import { sanitizeConsoleLine } from './sanitize';
import type { ConsoleConnectionPhase, ConsoleLine } from './state';

  encodeWingsMessage,
  normalizeProcessState,
  parseWingsMessage,
  parseWingsStats,
} from './protocol';

interface ConsoleConnectionCallbacks {
  onPhase: (phase: ConsoleConnectionPhase, reconnectAttempt?: number) => void;
  onError: (message: string) => void;
  onLine: (line: ConsoleLine) => void;
  onStatus: (state: ProcessState) => void;
  onStats: (stats: ResourceStats) => void;
}

interface ConsoleConnectionOptions {
  client: PterodactylClient;
  panelUrl: string;
  apiKey: string;
  serverUuid: string;
  callbacks: ConsoleConnectionCallbacks;
}

type NativeWebSocketConstructor = new (
  url: string,
  protocols?: string | string[] | null,
  options?: { headers: Record<string, string> },
) => WebSocket;

const reconnectDelays = [1_000, 2_000, 4_000, 8_000, 15_000] as const;

export class ConsoleConnection {
  private socket: WebSocket | null = null;
  private generation = 0;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private authTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private refreshingToken = false;
  private nextLineId = 1;
  private lastCommandAt = 0;
  private socketUrl: string | null = null;
  private requestedLogsForSocket = false;

  constructor(private readonly options: ConsoleConnectionOptions) {}

  start(): void {
    this.stopped = false;
    this.reconnectAttempt = 0;
    void this.connect(false);
  }

  stop(): void {
    this.stopped = true;
    this.generation += 1;
    this.clearTimers();
    const socket = this.socket;
    this.socket = null;
    if (socket && socket.readyState < WebSocket.CLOSING) {
      socket.close(1000, 'PteroPocket console closed');
    }
    this.options.callbacks.onPhase('idle', 0);
  }

  reconnect(): void {
    this.stopped = false;
    this.reconnectAttempt = 0;
    this.closeSocket('Manual reconnect');
    void this.connect(false);
  }

  sendCommand(command: string): { ok: boolean; reason?: string } {
    const trimmed = command.trim();
    if (!trimmed) return { ok: false, reason: 'Enter command first.' };
    if (
      !this.socket ||
      this.socket.readyState !== WebSocket.OPEN
    ) {
      return { ok: false, reason: 'Console is not connected.' };
    }
    const now = Date.now();
    if (now - this.lastCommandAt < 400) {
      return { ok: false, reason: 'Wait before sending another command.' };
    }
    this.lastCommandAt = now;
    this.socket.send(encodeWingsMessage('send command', [trimmed]));
    return { ok: true };
  }

  private async connect(reconnecting: boolean): Promise<void> {
    const generation = ++this.generation;
    this.clearTimers();
    this.options.callbacks.onPhase(
      reconnecting ? 'reconnecting' : 'requesting-credentials',
      this.reconnectAttempt,
    );

    try {
      const credentials = await getWebSocketCredentials(
        this.options.client,
        this.options.serverUuid,
      );
      if (this.stopped || generation !== this.generation) return;

      this.socketUrl = credentials.data.socket;
      this.requestedLogsForSocket = false;
      this.options.callbacks.onPhase('connecting', this.reconnectAttempt);
      const NativeWebSocket = WebSocket as unknown as NativeWebSocketConstructor;
      const socket =
        process.env.EXPO_OS === 'web'
          ? new WebSocket(credentials.data.socket)
}}}
// TODO: Complete implementation of src/features/console/connection.ts