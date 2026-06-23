import { PterodactylClient } from '@/api/client';
import { listDirectory } from '@/api/files';
import type {
import { PterodactylApiError } from '@/api/errors';
  AllocationAttributes,
  FileEntry,
  FractalList,
  FractalResource,
  PowerSignal,
  ResourceAttributes,
  ResourceStats,
  ServerAllocation,
  ServerAttributes,
  ServerDetail,
  ServerPage,
  ServerSummary,
  SignedUrlDescription,
  WebSocketCredentialsResponse,
} from '@/types/pterodactyl';

function malformed(message: string): never {
  throw new PterodactylApiError(message, 'malformed-response');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

export function normalizeServer(
  item: FractalList<ServerAttributes>['data'][number],
): ServerSummary {
  const attributes = item.attributes;
  const permissions = item.meta?.user_permissions;

  return {
    uuid: attributes.uuid,
    identifier: attributes.identifier,
    serverIdentifier: attributes.server_identifier ?? null,
    name: attributes.name,
    description: attributes.description?.trim() || null,
    node: attributes.node ?? null,
    status: attributes.status ?? null,
    isSuspended:
      attributes.status === 'suspended' || attributes.is_suspended === true,
    isInstalling:
      attributes.status === 'installing' || attributes.is_installing === true,
    isTransferring: attributes.is_transferring === true,
    isNodeUnderMaintenance: attributes.is_node_under_maintenance === true,
    permissionsCount: Array.isArray(permissions) ? permissions.length : null,
  };
}

export interface GetServersOptions {
  page?: number;
  perPage?: number;
  search?: string;
}

export async function getServers(
  client: PterodactylClient,
  options: GetServersOptions = {},
): Promise<ServerPage> {
  const query = new URLSearchParams({
    page: String(options.page ?? 1),
    per_page: String(options.perPage ?? 50),
  });
  if (options.search?.trim()) {
    query.set('filter[name]', options.search.trim());
  }

  const response = await client.get<unknown>(`?${query.toString()}`);
  if (!isRecord(response) || !Array.isArray(response.data)) {
    malformed('Panel returned invalid server list.');
  }

  for (const item of response.data) {
    if (
      !isRecord(item) ||
      !isRecord(item.attributes) ||
      typeof item.attributes.uuid !== 'string' ||
      typeof item.attributes.identifier !== 'string' ||
      typeof item.attributes.name !== 'string'
    ) {
      malformed('Panel returned invalid server record.');
    }
  }

  const typedResponse = response as unknown as FractalList<ServerAttributes>;
  const servers = typedResponse.data.map(normalizeServer);

  return {
    servers,
    total: typedResponse.meta?.pagination?.total ?? servers.length,
    currentPage: typedResponse.meta?.pagination?.current_page ?? 1,
    totalPages: typedResponse.meta?.pagination?.total_pages ?? 1,
  };
}

function finiteNonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

function normalizeAllocation(
  item: FractalList<AllocationAttributes>['data'][number],
): ServerAllocation {
  return {
    id: finiteNonNegative(item.attributes.id),
    ip: item.attributes.ip,
    alias: item.attributes.ip_alias ?? null,
    port: finiteNonNegative(item.attributes.port),
    notes: item.attributes.notes ?? null,
    isPrimary: item.attributes.is_default === true,
  };
}

export function normalizeServerDetail(
  item: FractalResource<ServerAttributes>,
): ServerDetail {
  const summary = normalizeServer(item);
  const attributes = item.attributes;
  const allocationItems = attributes.relationships?.allocations?.data ?? [];
  const allocations = allocationItems
    .filter(
      (allocation) =>
}
// TODO: Complete implementation of src/api/pterodactyl.ts