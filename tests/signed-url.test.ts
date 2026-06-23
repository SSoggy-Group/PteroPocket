import { describe, expect, it } from 'vitest';

import { describeSignedUrl } from '../src/api/pterodactyl';

describe('describeSignedUrl', () => {
  it('returns safe metadata without returning query value', () => {
    expect(
      describeSignedUrl(
        'https://node.example.com/download/file?token=super-secret',
      ),
    ).toEqual({
      host: 'node.example.com',
      protocol: 'https',
      path: '/download/file',
      hasCredentialQuery: true,
    });
  });
});
