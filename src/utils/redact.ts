const CLIENT_KEY_PATTERN = /\bptlc_[A-Za-z0-9_-]+\b/gi;
const APPLICATION_KEY_PATTERN = /\bptla_[A-Za-z0-9_-]+\b/gi;
const BEARER_PATTERN = /\bBearer\s+[^\s,;]+/gi;
const TOKEN_QUERY_PATTERN =
  /([?&](?:token|jwt|signature|x-amz-signature|x-amz-credential)=)[^&\s]+/gi;

function replaceKnownSecret(text: string, secret: string): string {
  if (!secret) {
    return text;
  }

  return text.split(secret).join('[REDACTED]');
}

export function redactSensitive(
  value: unknown,
  knownSecrets: readonly string[] = [],
): string {
  let text: string;

  if (value instanceof Error) {
    text = value.message;
  } else if (typeof value === 'string') {
    text = value;
  } else {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  }

  for (const secret of knownSecrets) {
    text = replaceKnownSecret(text, secret);
  }

  return text
    .replace(CLIENT_KEY_PATTERN, '[REDACTED_CLIENT_KEY]')
    .replace(APPLICATION_KEY_PATTERN, '[REDACTED_APPLICATION_KEY]')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(TOKEN_QUERY_PATTERN, '$1[REDACTED]');
}

export function truncateSafe(text: string, maxLength = 2_000): string {
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength)}… [truncated]`;
}
