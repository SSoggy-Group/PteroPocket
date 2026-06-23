import { describe, expect, it } from 'vitest';

import {
  normalizeResourceStats,
  normalizeServerDetail,
} from '@/api/pterodactyl';
import type {
  FractalResource,
  ResourceAttributes,
  ServerAttributes,
} from '@/types/pterodactyl';

describe('server normalizers', () => {
  it('normalizes detail permissions, limits, and primary allocation', () => {
    const response: FractalResource<ServerAttributes> = {
      object: 'server',
      attributes: {
        identifier: 'abc12345',
        uuid: '11111111-2222-3333-4444-555555555555',
        name: 'Test server',
        node: 'Node 1',
        limits: { memory: 2048, disk: 10240, cpu: 200, io: 500 },
        feature_limits: { databases: 2, allocations: 3, backups: 4 },
        relationships: {
          allocations: {
            object: 'list',
            data: [
              {
                object: 'allocation',
                attributes: {
                  id: 7,
                  ip: '127.0.0.1',
                  ip_alias: 'game.example.com',
                  port: 25565,
                  is_default: true,
                },
              },
            ],
          },
        },
      },
      meta: {
        is_server_owner: false,
        user_permissions: ['control.start', 'websocket.connect'],
      },
    };

    const server = normalizeServerDetail(response);

    expect(server.permissions).toEqual([
      'control.start',
      'websocket.connect',
    ]);
    expect(server.primaryAllocation?.alias).toBe('game.example.com');
    expect(server.limits.memoryMiB).toBe(2048);
    expect(server.featureLimits.backups).toBe(4);
  });

  it('clamps invalid resource numbers and normalizes stopped to offline', () => {
    const response: FractalResource<ResourceAttributes> = {
      object: 'stats',
      attributes: {
        current_state: 'stopped',
        resources: {
          memory_bytes: -1,
          cpu_absolute: 12.5,
          disk_bytes: Number.NaN,
          uptime: 60_000,
        },
      },
    };

    const stats = normalizeResourceStats(response, '2026-06-22T12:00:00Z');

    expect(stats.state).toBe('offline');
    expect(stats.memoryBytes).toBe(0);
    expect(stats.diskBytes).toBe(0);
    expect(stats.cpuAbsolutePercent).toBe(12.5);
    expect(stats.receivedAt).toBe('2026-06-22T12:00:00Z');
  });
});
