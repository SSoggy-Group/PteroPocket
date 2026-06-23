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
}}}}
// TODO: Complete implementation of tests/backups-api.test.ts