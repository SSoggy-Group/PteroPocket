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
// TODO: Complete implementation of src/utils/redact.ts