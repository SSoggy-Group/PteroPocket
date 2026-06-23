import { PterodactylClient } from '@/api/client';
import { apiErrorMessage } from '@/api/errors';
import { getWebSocketCredentials } from '@/api/pterodactyl';
import type { ProcessState, ResourceStats } from '@/types/pterodactyl';
import { redactSensitive } from '@/utils/redact';

import {
  encodeWingsMessage,
  normalizeProcessState,
  parseWingsMessage,
  parseWingsStats,
} from './protocol';
import { sanitizeConsoleLine } from './sanitize';
import type { ConsoleConnectionPhase, ConsoleLine } from './state';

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
          : new NativeWebSocket(credentials.data.socket, null, {
              headers: { Origin: this.options.panelUrl },
            });
      this.socket = socket;

      this.authTimer = setTimeout(() => {
        if (generation !== this.generation || this.stopped) return;
        this.reportError('WebSocket authentication timed out.');
        this.closeSocket('Authentication timeout');
      }, 15_000);

      socket.onopen = () => {
        if (generation !== this.generation || this.stopped) return;
        this.options.callbacks.onPhase('authenticating', this.reconnectAttempt);
        socket.send(encodeWingsMessage('auth', [credentials.data.token]));
      };

      socket.onmessage = (event) => {
        if (generation !== this.generation || this.stopped) return;
        this.handleMessage(event.data, credentials.data.token);
      };

      socket.onerror = (event) => {
        if (generation !== this.generation || this.stopped) return;
        const detail =
          event && typeof event === 'object' && 'message' in event
            ? String(event.message)
            : 'WebSocket connection failed.';
        this.reportError(detail, [credentials.data.token]);
        if (socket.readyState < WebSocket.CLOSING) {
          socket.close(1011, 'WebSocket error');
        }
      };

      socket.onclose = (event) => {
        if (generation !== this.generation) return;
        this.socket = null;
        this.clearAuthTimer();
        if (this.stopped) return;
        if (event.code === 4409) {
          this.reportError('Server is suspended.');
          return;
        }
        this.scheduleReconnect();
      };
    } catch (error) {
      if (generation !== this.generation || this.stopped) return;
      this.reportError(apiErrorMessage(error));
      this.scheduleReconnect();
    }
  }

  private handleMessage(data: unknown, token: string): void {
    const parsed = parseWingsMessage(data);
    if (!parsed.ok) {
      this.appendLine('warning', parsed.reason);
      return;
    }

    const { event, args } = parsed.message;
    switch (event) {
      case 'auth success':
        this.clearAuthTimer();
        this.reconnectAttempt = 0;
        this.options.callbacks.onPhase('connected', 0);
        if (!this.requestedLogsForSocket) {
          this.socket?.send(encodeWingsMessage('send logs'));
          this.requestedLogsForSocket = true;
        }
        this.socket?.send(encodeWingsMessage('send stats'));
        return;
      case 'token expiring':
      case 'token expired':
        void this.refreshToken();
        return;
      case 'console output':
      case 'install output':
      case 'transfer logs': {
        const raw = args[0] ?? '';
        const parts = raw.split(/\r?\n/).filter((line) => line.length > 0);
        for (const part of parts.length ? parts : ['']) {
          this.appendLine(
            'console',
            sanitizeConsoleLine(part, [this.options.apiKey, token]),
          );
        }
        return;
      }
      case 'status':
        this.options.callbacks.onStatus(normalizeProcessState(args[0]));
        return;
      case 'stats': {
        const stats = parseWingsStats(args[0]);
        if (stats) this.options.callbacks.onStats(stats);
        return;
      }
      case 'daemon error':
      case 'jwt error':
        this.appendLine(
          'error',
          sanitizeConsoleLine(args[0] ?? event, [this.options.apiKey, token]),
        );
        if (event === 'jwt error') void this.refreshToken();
        return;
      case 'throttled':
        this.appendLine(
          'warning',
          `Wings throttled ${args[0] ?? 'request'}.`,
        );
        return;
      case 'daemon message':
      case 'install started':
      case 'install completed':
      case 'backup completed':
      case 'backup restore completed':
      case 'transfer status':
        this.appendLine(
          'system',
          sanitizeConsoleLine(
            `${event}${args[0] ? `: ${args[0]}` : ''}`,
            [this.options.apiKey, token],
          ),
        );
        return;
      default:
        return;
    }
  }

  private async refreshToken(): Promise<void> {
    if (this.refreshingToken || this.stopped) return;
    this.refreshingToken = true;
    try {
      const credentials = await getWebSocketCredentials(
        this.options.client,
        this.options.serverUuid,
      );
      if (
        !this.socket ||
        this.socket.readyState !== WebSocket.OPEN ||
        credentials.data.socket !== this.socketUrl
      ) {
        this.reconnect();
        return;
      }
      this.socket.send(encodeWingsMessage('auth', [credentials.data.token]));
      this.appendLine('system', 'Console session renewed.');
    } catch (error) {
      this.reportError(`Token refresh failed: ${apiErrorMessage(error)}`);
      this.reconnect();
    } finally {
      this.refreshingToken = false;
    }
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    const index = Math.min(
      this.reconnectAttempt,
      reconnectDelays.length - 1,
    );
    const delay = reconnectDelays[index] ?? 15_000;
    this.reconnectAttempt += 1;
    this.options.callbacks.onPhase('reconnecting', this.reconnectAttempt);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect(true);
    }, delay);
  }

  private appendLine(kind: ConsoleLine['kind'], text: string): void {
    if (!text) return;
    this.options.callbacks.onLine({
      id: this.nextLineId++,
      kind,
      text,
      timestamp: Date.now(),
    });
  }

  private reportError(message: string, extraSecrets: readonly string[] = []): void {
    this.options.callbacks.onError(
      redactSensitive(message, [this.options.apiKey, ...extraSecrets]),
    );
  }

  private closeSocket(reason: string): void {
    this.generation += 1;
    this.clearTimers();
    const socket = this.socket;
    this.socket = null;
    if (socket && socket.readyState < WebSocket.CLOSING) {
      socket.close(1000, reason);
    }
  }

  private clearAuthTimer(): void {
    if (this.authTimer) clearTimeout(this.authTimer);
    this.authTimer = null;
  }

  private clearTimers(): void {
    this.clearAuthTimer();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }
}
