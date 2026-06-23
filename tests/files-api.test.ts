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
}}}}}
// TODO: Complete implementation of tests/files-api.test.ts