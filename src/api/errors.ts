import { redactSensitive } from '@/utils/redact';

export type ApiErrorCategory =
  | 'invalid-url'
  | 'invalid-api-key'
  | 'permission-denied'
  | 'not-found'
  | 'conflict'
  | 'validation'
  | 'panel-offline'
  | 'node-unavailable'
  | 'malformed-response'
  | 'websocket-failure'
  | 'rate-limit'
  | 'timeout'
  | 'unknown';

export class PterodactylApiError extends Error {
  constructor(
    message: string,
    public readonly category: ApiErrorCategory,
    public readonly status: number | null = null,
    public readonly retryAfterSeconds: number | null = null,
  ) {
    super(redactSensitive(message));
    this.name = 'PterodactylApiError';
  }
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof PterodactylApiError) {
}}
// TODO: Complete implementation of src/api/errors.ts