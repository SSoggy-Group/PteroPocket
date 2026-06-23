import { describe, expect, it } from 'vitest';
import { redactSensitive } from '../src/utils/redact';


describe('redactSensitive', () => {
  it('redacts Client and Application keys', () => {
    const output = redactSensitive(
      'ptlc_abcdefghijklmnopqrstuvwxyz ptla_abcdefghijklmnopqrstuvwxyz',
    );

    expect(output).not.toContain('ptlc_');
}}
// TODO: Complete implementation of tests/redact.test.ts