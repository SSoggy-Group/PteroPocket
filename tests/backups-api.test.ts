import { describe, expect, it } from 'vitest';

import type { PterodactylClient } from '@/api/client';
import {
  createBackup,
  deleteBackup,
  listBackups,
  toggleBackupLock,
} from '@/api/backups';

describe('backup Client API mapping', () => {
  it('derives backup states and pagination', async () => {
    const client = {
      get: async () => ({
        object: 'list',
        data: [
          {
            object: 'backup',
            attributes: {
              uuid: 'creating',
              name: 'Creating',
              is_successful: false,
              is_locked: false,
              bytes: 0,
              created_at: '2026-06-22T12:00:00Z',
              completed_at: null,
            },
          },
          {
            object: 'backup',
            attributes: {
              uuid: 'done',
              name: 'Done',
              is_successful: true,
              is_locked: true,
              bytes: 100,
              created_at: '2026-06-22T12:00:00Z',
              completed_at: '2026-06-22T12:01:00Z',
            },
          },
        ],
        meta: {
          backup_count: 2,
          pagination: {
            total: 2,
            count: 2,
            per_page: 50,
            current_page: 1,
            total_pages: 1,
          },
        },
      }),
    } as unknown as PterodactylClient;

    const page = await listBackups(client, 'uuid');

    expect(page.backups.map((backup) => backup.state)).toEqual([
      'creating',
      'completed',
    ]);
    expect(page.backupCount).toBe(2);
  });

  it('uses exact create, lock, and delete requests', async () => {
    const calls: unknown[][] = [];
    const backupResponse = {
      object: 'backup',
      attributes: {
        uuid: 'backup',
        name: 'Backup',
        is_successful: false,
        is_locked: false,
        created_at: '2026-06-22T12:00:00Z',
        completed_at: null,
      },
    };
    const client = {
      post: async (...args: unknown[]) => {
        calls.push(['post', ...args]);
        return backupResponse;
      },
      delete: async (...args: unknown[]) => {
        calls.push(['delete', ...args]);
      },
    } as unknown as PterodactylClient;

    await createBackup(client, 'uuid', {
      name: 'Before update',
      ignored: 'cache\nlogs',
      isLocked: true,
    });
    await toggleBackupLock(client, 'uuid', 'backup');
    await deleteBackup(client, 'uuid', 'backup');

    expect(calls).toEqual([
      [
        'post',
        '/servers/uuid/backups',
        {
          name: 'Before update',
          ignored: 'cache\nlogs',
          is_locked: true,
        },
      ],
      ['post', '/servers/uuid/backups/backup/lock'],
      [
        'delete',
        '/servers/uuid/backups/backup',
        { responseType: 'none' },
      ],
    ]);
  });
});
