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
    return error.message;
  }

  return redactSensitive(error);
}

export function categoryForStatus(status: number): ApiErrorCategory {
  if (status === 401) {
    return 'invalid-api-key';
  }
  if (status === 403) {
    return 'permission-denied';
  }
  if (status === 404) {
    return 'not-found';
  }
  if (status === 409) {
    return 'conflict';
  }
  if (status === 422) {
    return 'validation';
  }
  if (status === 429) {
    return 'rate-limit';
  }
  if (status === 502 || status === 504) {
    return 'node-unavailable';
  }
  return 'unknown';
}

export function fallbackMessageForStatus(status: number): string {
  if (status === 401) {
    return 'Client API key was rejected.';
  }
  if (status === 403) {
    return 'Permission denied by panel.';
  }
  if (status === 404) {
    return 'Requested server or endpoint was not found.';
  }
  if (status === 429) {
    return 'Panel rate limit reached. Wait before retrying.';
  }
  if (status === 409) {
    return 'Server state does not allow this request.';
  }
  if (status === 422) {
    return 'Panel rejected request data.';
  }
  if (status === 502 || status === 504) {
    return 'Panel is reachable, but Wings node is unavailable.';
  }
  if (status >= 500) {
    return 'Panel or Wings could not complete request.';
  }
  return `Panel request failed with HTTP ${status}.`;
}
