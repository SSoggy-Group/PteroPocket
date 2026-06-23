import { describe, expect, it } from 'vitest';
import {
import type {

  normalizeResourceStats,
  normalizeServerDetail,
} from '@/api/pterodactyl';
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
}}}}}}}}
// TODO: Complete implementation of tests/server-normalizers.test.ts