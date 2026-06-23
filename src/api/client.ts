import { fetch as expoFetch } from 'expo/fetch';
import {
import type { PanelCredentials } from '@/types/panel';
import { redactSensitive } from '@/utils/redact';

  categoryForStatus,
  fallbackMessageForStatus,
  PterodactylApiError,
} from '@/api/errors';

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
}}
// TODO: Complete implementation of src/api/client.ts