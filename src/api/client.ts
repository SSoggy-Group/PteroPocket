import { fetch as expoFetch } from 'expo/fetch';

import {
  categoryForStatus,
  fallbackMessageForStatus,
  PterodactylApiError,
} from '@/api/errors';
import type { PanelCredentials } from '@/types/panel';
import { redactSensitive } from '@/utils/redact';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type ResponseType = 'json' | 'text' | 'none';

interface RequestOptions {
  body?: unknown;
  contentType?: 'application/json' | 'text/plain';
  responseType?: ResponseType;
  timeoutMs?: number;
}

interface PterodactylErrorBody {
  errors?: {
    code?: string;
    status?: string;
    detail?: string;
  }[];
}

function createUrl(baseUrl: string, path: string): string {
  const base = new URL(`${baseUrl.replace(/\/+$/, '')}/`);
  const clientRoot = new URL('api/client', base);
  let relativePath = path.trim();

  if (/^[a-z][a-z\d+\-.]*:/i.test(relativePath) || relativePath.startsWith('//')) {
    throw new PterodactylApiError(
      'Absolute API paths are not allowed.',
      'invalid-url',
    );
  }

  if (relativePath.startsWith('/api/client')) {
    relativePath = relativePath.slice('/api/client'.length);
  } else if (relativePath.startsWith('/api/')) {
    throw new PterodactylApiError(
      'Only Pterodactyl Client API paths are allowed.',
      'invalid-url',
    );
  }

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(relativePath);
  } catch {
    throw new PterodactylApiError('API path encoding is invalid.', 'invalid-url');
  }

  if (decodedPath.split(/[/?#]/).includes('..')) {
    throw new PterodactylApiError(
      'API path traversal is not allowed.',
      'invalid-url',
    );
  }

  relativePath = relativePath.replace(/^\/+/, '');
  const target = relativePath
    ? new URL(`${clientRoot.pathname.replace(/\/$/, '')}/${relativePath}`, base.origin)
    : clientRoot;
  const rootPath = clientRoot.pathname.replace(/\/$/, '');

  if (
    target.origin !== base.origin ||
    (target.pathname !== rootPath && !target.pathname.startsWith(`${rootPath}/`))
  ) {
    throw new PterodactylApiError(
      'Request escaped Pterodactyl Client API boundary.',
      'invalid-url',
    );
  }

  return target.toString();
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds);
  }

  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return null;
  }

  return Math.max(0, Math.ceil((date - Date.now()) / 1_000));
}

async function safeErrorDetail(
  response: Response,
  knownSecrets: readonly string[],
): Promise<string | null> {
  const text = await response.text().catch(() => '');
  if (!text) {
    return null;
  }

  try {
    const body = JSON.parse(text) as PterodactylErrorBody;
    return body.errors?.[0]?.detail
      ? redactSensitive(body.errors[0].detail, knownSecrets)
      : null;
  } catch {
    return redactSensitive(text, knownSecrets).slice(0, 500);
  }
}

export class PterodactylClient {
  constructor(private readonly credentials: PanelCredentials) {}

  private async request<T>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 20_000,
    );

    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${this.credentials.apiKey}`,
    };

    let body: string | undefined;
    if (options.body !== undefined) {
      if (options.contentType === 'text/plain') {
        headers['Content-Type'] = 'text/plain';
        body = String(options.body);
      } else {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.body);
      }
    }

    try {
      const response = await expoFetch(createUrl(this.credentials.panelUrl, path), {
        method,
        headers,
        body,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        throw new PterodactylApiError(
          'Panel redirected authenticated request. Enter final canonical panel URL.',
          'invalid-url',
          response.status,
        );
      }

      if (!response.ok) {
        const detail = await safeErrorDetail(response, [
          this.credentials.apiKey,
        ]);
        throw new PterodactylApiError(
          detail ?? fallbackMessageForStatus(response.status),
          categoryForStatus(response.status),
          response.status,
          parseRetryAfter(response.headers.get('retry-after')),
        );
      }

      const responseType =
        options.responseType ?? (response.status === 204 ? 'none' : 'json');
      if (responseType === 'none') {
        return undefined as T;
      }
      if (responseType === 'text') {
        return (await response.text()) as T;
      }

      try {
        return (await response.json()) as T;
      } catch {
        throw new PterodactylApiError(
          'Panel returned malformed JSON.',
          'malformed-response',
          response.status,
        );
      }
    } catch (error) {
      if (error instanceof PterodactylApiError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new PterodactylApiError(
          'Panel request timed out.',
          'timeout',
        );
      }

      throw new PterodactylApiError(
        'Panel could not be reached. Check URL, network, and TLS certificate.',
        'panel-offline',
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  get<T>(path: string, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return this.request<T>('GET', path, options);
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>('POST', path, { ...options, body });
  }

  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>('PUT', path, { ...options, body });
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>('PATCH', path, { ...options, body });
  }

  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('DELETE', path, options);
  }
}
