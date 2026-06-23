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
  let mode: 'none' | 'start' | 'csi' | 'osc' | 'osc-escape' = 'none';

  for (const character of value) {
    const code = character.charCodeAt(0);
    if (mode === 'start') {
      mode = character === '[' ? 'csi' : character === ']' ? 'osc' : 'none';
      continue;
    }
    if (mode === 'csi') {
      if (code >= 0x40 && code <= 0x7e) mode = 'none';
      continue;
    }
    if (mode === 'osc') {
      if (code === 0x07) mode = 'none';
      else if (code === 0x1b) mode = 'osc-escape';
      continue;
    }
    if (mode === 'osc-escape') {
      mode = character === '\\' ? 'none' : 'osc';
      continue;
    }
    if (code === 0x1b) {
      mode = 'start';
      continue;
    }

    const whitespace = code === 0x09 || code === 0x0a || code === 0x0d;
    if ((code >= 0x20 && code !== 0x7f) || whitespace) output += character;
  }

  return output;
}
