import { describe, expect, it } from 'vitest';

import { sendPowerSignal } from '@/api/pterodactyl';
import type { PterodactylClient } from '@/api/client';
import type { ServerDetail } from '@/types/pterodactyl';
import { powerAvailability } from '@/utils/permissions';

function server(overrides: Partial<ServerDetail> = {}): ServerDetail {
  return {
    uuid: 'uuid',
    identifier: 'abc12345',
    serverIdentifier: null,
    name: 'Server',
    description: null,
    node: 'Node',
    status: null,
    isSuspended: false,
    isInstalling: false,
    isTransferring: false,
    isNodeUnderMaintenance: false,
    permissionsCount: 1,
    isOwner: false,
    permissions: ['control.start'],
    allocations: [],
    primaryAllocation: null,
    sftpHost: null,
    sftpPort: null,
    limits: {
      memoryMiB: 0,
      swapMiB: 0,
      diskMiB: 0,
      ioWeight: 500,
      cpuPercent: 0,
      threads: null,
      oomDisabled: false,
    },
    featureLimits: { databases: 0, allocations: 0, backups: 0 },
    invocation: null,
    dockerImage: null,
    eggFeatures: [],
    ...overrides,
  };
}

describe('power availability', () => {
  it('allows owner actions regardless of explicit permission list', () => {
    expect(
      powerAvailability(
        server({ isOwner: true, permissions: [] }),
        'running',
        'restart',
      ).allowed,
    ).toBe(true);
  });

  it('rejects missing permission', () => {
    expect(powerAvailability(server(), 'running', 'stop')).toEqual({
      allowed: false,
      reason: 'Missing control.stop permission',
    });
  });

  it('rejects duplicate and incompatible state actions', () => {
    expect(
      powerAvailability(server(), 'offline', 'start', true).reason,
    ).toBe('Another power action is pending');
    expect(powerAvailability(server(), 'running', 'start').allowed).toBe(false);
    expect(
      powerAvailability(
        server({ permissions: ['control.stop'] }),
        'offline',
        'kill',
      ).allowed,
    ).toBe(false);
  });
});

describe('power endpoint', () => {
  it('posts exact Client API power payload without retry behavior', async () => {
    const calls: unknown[][] = [];
    const client = {
      post: async (...args: unknown[]) => {
        calls.push(args);
      },
    } as unknown as PterodactylClient;

    await sendPowerSignal(client, 'server uuid', 'restart');

    expect(calls).toEqual([
      [
        '/servers/server%20uuid/power',
        { signal: 'restart' },
        { responseType: 'none' },
      ],
    ]);
  });
});
