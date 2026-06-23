import { redactSensitive } from '@/utils/redact';
import { MAX_CONSOLE_LINE_LENGTH } from './protocol';


export function sanitizeConsoleLine(
  value: string,
  knownSecrets: readonly string[],
): string {
  const withoutControls = stripTerminalControls(value);
  const redacted = redactSensitive(withoutControls, knownSecrets).replace(
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    '[REDACTED_JWT]',
  );
  return redacted.slice(0, MAX_CONSOLE_LINE_LENGTH);
}

function stripTerminalControls(value: string): string {
  let output = '';
}
// TODO: Complete implementation of src/features/console/sanitize.ts