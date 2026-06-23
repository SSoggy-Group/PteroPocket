import { describe, expect, it } from 'vitest';

import { redactSensitive } from '../src/utils/redact';

describe('redactSensitive', () => {
  it('redacts Client and Application keys', () => {
    const output = redactSensitive(
      'ptlc_abcdefghijklmnopqrstuvwxyz ptla_abcdefghijklmnopqrstuvwxyz',
    );

    expect(output).not.toContain('ptlc_');
    expect(output).not.toContain('ptla_');
  });

  it('redacts Bearer values and signed query values', () => {
    const output = redactSensitive(
      'Authorization: Bearer secret-token https://node.test/file?token=secret',
    );

    expect(output).toContain('Bearer [REDACTED]');
    expect(output).toContain('token=[REDACTED]');
    expect(output).not.toContain('secret-token');
  });

  it('redacts an exact known secret', () => {
    expect(redactSensitive('failed key-123', ['key-123'])).toBe(
      'failed [REDACTED]',
    );
  });
});
