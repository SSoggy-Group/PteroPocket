import { describe, expect, it } from 'vitest';

import type { PterodactylClient } from '@/api/client';
import {
  createFolder,
  deleteEntries,
  listDirectory,
  renameEntry,
  writeFileContent,
} from '@/api/files';

describe('file Client API mapping', () => {
  it('normalizes and sorts folders before files', async () => {
    const client = {
      get: async () => ({
        object: 'list',
        data: [
          {
            object: 'file_object',
            attributes: {
              name: 'z.txt',
              size: 10,
              is_file: true,
              mimetype: 'text/plain',
            },
          },
          {
            object: 'file_object',
            attributes: {
              name: 'config',
              size: 0,
              is_file: false,
              mimetype: 'inode/directory',
            },
          },
        ],
      }),
    } as unknown as PterodactylClient;

    const files = await listDirectory(client, 'uuid', '/');

    expect(files.map((file) => file.name)).toEqual(['config', 'z.txt']);
    expect(files[1]?.isLikelyEditable).toBe(true);
  });

  it('uses exact mutation paths and payloads', async () => {
    const calls: unknown[][] = [];
    const client = {
      post: async (...args: unknown[]) => calls.push(['post', ...args]),
      put: async (...args: unknown[]) => calls.push(['put', ...args]),
    } as unknown as PterodactylClient;

    await createFolder(client, 'uuid', '/plugins', 'new');
    await renameEntry(client, 'uuid', '/plugins', 'old.yml', 'new.yml');
    await deleteEntries(client, 'uuid', '/plugins', ['old.jar']);
    await writeFileContent(client, 'uuid', '/server.properties', 'motd=test');

    expect(calls).toEqual([
      [
        'post',
        '/servers/uuid/files/create-folder',
        { root: '/plugins', name: 'new' },
        { responseType: 'none' },
      ],
      [
        'put',
        '/servers/uuid/files/rename',
        {
          root: '/plugins',
          files: [{ from: 'old.yml', to: 'new.yml' }],
        },
        { responseType: 'none' },
      ],
      [
        'post',
        '/servers/uuid/files/delete',
        { root: '/plugins', files: ['old.jar'] },
        { responseType: 'none' },
      ],
      [
        'post',
        '/servers/uuid/files/write?file=%2Fserver.properties',
        'motd=test',
        {
          contentType: 'text/plain',
          responseType: 'none',
          timeoutMs: 30_000,
        },
      ],
    ]);
  });
});
