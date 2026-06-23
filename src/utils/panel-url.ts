export class PanelInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PanelInputError';
  }
}

export interface NormalizedPanelUrl {
  url: string;
  isHttps: boolean;
  warning: string | null;
}

function devMode(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

export function normalizePanelUrl(
  input: string,
  allowInsecureHttp = devMode(),
): NormalizedPanelUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new PanelInputError('Enter panel URL.');
  }

  const withScheme = /^[a-z][a-z\d+\-.]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new PanelInputError('Panel URL is invalid.');
  }

  if (!parsed.hostname) {
    throw new PanelInputError('Panel URL needs hostname.');
  }

  if (parsed.username || parsed.password) {
    throw new PanelInputError('Panel URL cannot contain username or password.');
  }

  if (parsed.search || parsed.hash) {
    throw new PanelInputError('Remove query string and fragment from panel URL.');
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new PanelInputError('Panel URL must use HTTPS.');
  }

  const isHttps = parsed.protocol === 'https:';
  if (!isHttps && !allowInsecureHttp) {
    throw new PanelInputError('HTTPS is required in production builds.');
  }

  let pathname = parsed.pathname.replace(/\/+$/, '');
  if (pathname.toLowerCase().endsWith('/api/client')) {
    pathname = pathname.slice(0, -'/api/client'.length);
  }

  parsed.pathname = pathname || '/';
  const normalized = parsed.toString().replace(/\/$/, '');

  return {
    url: normalized,
    isHttps,
    warning: isHttps
      ? null
      : 'HTTP exposes API key. Allowed only in development build.',
  };
}

export interface ApiKeyValidation {
  warning: string | null;
}

export function validateClientApiKey(input: string): ApiKeyValidation {
  const key = input.trim();
  if (!key) {
    throw new PanelInputError('Enter Client API key.');
  }

  if (key.startsWith('ptla_')) {
    throw new PanelInputError(
      'Application API key detected. Use Client API key, usually starting with ptlc_.',
    );
  }

  if (key.length < 20 || /\s/.test(key)) {
    throw new PanelInputError('API key format looks invalid.');
  }

  return {
    warning: key.startsWith('ptlc_')
      ? null
      : 'Key does not use standard ptlc_ prefix. Continue only for compatible panel fork.',
  };
}
