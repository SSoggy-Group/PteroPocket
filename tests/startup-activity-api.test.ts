import { describe, expect, it } from 'vitest';
import type { PterodactylClient } from '@/api/client';
import { listActivity } from '@/api/activity';
import {

  getStartupConfig,
  updateStartupVariable,
} from '@/api/startup';

describe('startup Client API mapping', () => {
  it('normalizes startup metadata and variable values', async () => {
    const client = {
      get: async () => ({
        object: 'list',
        data: [
          {
            object: 'egg_variable',
            attributes: {
              name: 'Port',
              description: 'Server port',
              env_variable: 'SERVER_PORT',
              default_value: '25565',
              server_value: '25566',
              is_editable: true,
              rules: 'required|integer',
            },
          },
        ],
        meta: {
          startup_command: 'java -jar server.jar',
          raw_startup_command: 'java -jar {{SERVER_JARFILE}}',
          docker_images: { Java: 'ghcr.io/example/java' },
        },
      }),
    } as unknown as PterodactylClient;

    const config = await getStartupConfig(client, 'uuid');

    expect(config.variables[0]?.environmentKey).toBe('SERVER_PORT');
    expect(config.startupCommand).toBe('java -jar server.jar');
  });

  it('sends exact variable update payload', async () => {
    const calls: unknown[][] = [];
    const client = {
      put: async (...args: unknown[]) => {
}}}}
// TODO: Complete implementation of tests/startup-activity-api.test.ts