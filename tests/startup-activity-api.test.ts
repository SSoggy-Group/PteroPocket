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
        calls.push(args);
        return {
          object: 'egg_variable',
          attributes: {
            name: 'Port',
            description: '',
            env_variable: 'SERVER_PORT',
            default_value: '25565',
            server_value: '25566',
            is_editable: true,
            rules: 'required|integer',
          },
        };
      },
    } as unknown as PterodactylClient;

    await updateStartupVariable(client, 'uuid', 'SERVER_PORT', '25566');

    expect(calls).toEqual([
      [
        '/servers/uuid/startup/variable',
        { key: 'SERVER_PORT', value: '25566' },
      ],
    ]);
  });
});

describe('activity Client API mapping', () => {
  it('requests actor relationship and normalizes actor name', async () => {
    const calls: string[] = [];
    const client = {
      get: async (path: string) => {
        calls.push(path);
        return {
          object: 'list',
          data: [
            {
              object: 'activity_log',
              attributes: {
                id: 'id',
                event: 'server:power.start',
                is_api: true,
                ip: null,
                description: 'Server started',
                properties: {},
                has_additional_metadata: false,
                timestamp: '2026-06-22T12:00:00Z',
              },
              relationships: {
                actor: {
                  object: 'user',
                  attributes: {
                    first_name: 'Test',
                    last_name: 'User',
                  },
                },
              },
            },
          ],
          meta: {
            pagination: {
              total: 1,
              count: 1,
              per_page: 50,
              current_page: 1,
              total_pages: 1,
            },
          },
        };
      },
    } as unknown as PterodactylClient;

    const page = await listActivity(client, 'uuid', 1, 'power');

    expect(page.entries[0]?.actorName).toBe('Test User');
    expect(calls[0]).toContain('include=actor');
    expect(calls[0]).toContain('filter%5Bevent%5D=power');
  });
});
