import { PterodactylClient } from '@/api/client';
import { listDirectory } from '@/api/files';
import type {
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
import { PterodactylApiError } from '@/api/errors';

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
        typeof allocation.attributes?.ip === 'string' &&
        typeof allocation.attributes?.port === 'number',
    )
    .map(normalizeAllocation);

  return {
    ...summary,
    isOwner:
      item.meta?.is_server_owner === true ||
      attributes.server_owner === true,
    permissions: Array.isArray(item.meta?.user_permissions)
      ? item.meta.user_permissions.filter(
          (permission): permission is string => typeof permission === 'string',
        )
      : [],
    allocations,
    primaryAllocation:
      allocations.find((allocation) => allocation.isPrimary) ??
      allocations[0] ??
      null,
    sftpHost:
      typeof attributes.sftp_details?.ip === 'string'
        ? attributes.sftp_details.ip
        : null,
    sftpPort:
      typeof attributes.sftp_details?.port === 'number'
        ? attributes.sftp_details.port
        : null,
    limits: {
      memoryMiB: finiteNonNegative(attributes.limits?.memory),
      swapMiB: finiteNonNegative(attributes.limits?.swap),
      diskMiB: finiteNonNegative(attributes.limits?.disk),
      ioWeight: finiteNonNegative(attributes.limits?.io),
      cpuPercent: finiteNonNegative(attributes.limits?.cpu),
      threads: attributes.limits?.threads ?? null,
      oomDisabled: attributes.limits?.oom_disabled === true,
    },
    featureLimits: {
      databases: finiteNonNegative(attributes.feature_limits?.databases),
      allocations: finiteNonNegative(attributes.feature_limits?.allocations),
      backups: finiteNonNegative(attributes.feature_limits?.backups),
    },
    invocation:
      typeof attributes.invocation === 'string' ? attributes.invocation : null,
    dockerImage:
      typeof attributes.docker_image === 'string'
        ? attributes.docker_image
        : null,
    eggFeatures: Array.isArray(attributes.egg_features)
      ? attributes.egg_features.filter(
          (feature): feature is string => typeof feature === 'string',
        )
      : [],
  };
}

export async function getServerDetails(
  client: PterodactylClient,
  serverUuid: string,
): Promise<ServerDetail> {
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}`,
  );
  if (
    !isRecord(response) ||
    !isRecord(response.attributes) ||
    typeof response.attributes.uuid !== 'string' ||
    typeof response.attributes.identifier !== 'string' ||
    typeof response.attributes.name !== 'string'
  ) {
    malformed('Panel returned invalid server details.');
  }

  return normalizeServerDetail(
    response as unknown as FractalResource<ServerAttributes>,
  );
}

function processState(value: unknown): ResourceStats['state'] {
  if (value === 'running' || value === 'starting' || value === 'stopping') {
    return value;
  }
  return 'offline';
}

export function normalizeResourceStats(
  item: FractalResource<ResourceAttributes>,
  receivedAt = new Date().toISOString(),
): ResourceStats {
  const attributes = item.attributes;
  const resources = attributes.resources ?? {};
  return {
    state: processState(attributes.current_state),
    isSuspended: attributes.is_suspended === true,
    memoryBytes: finiteNonNegative(resources.memory_bytes),
    cpuAbsolutePercent: finiteNonNegative(resources.cpu_absolute),
    diskBytes: finiteNonNegative(resources.disk_bytes),
    networkRxBytes: finiteNonNegative(resources.network_rx_bytes),
    networkTxBytes: finiteNonNegative(resources.network_tx_bytes),
    uptimeMs: finiteNonNegative(resources.uptime),
    receivedAt,
  };
}

export async function getServerResources(
  client: PterodactylClient,
  serverUuid: string,
): Promise<ResourceStats> {
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/resources`,
  );
  if (!isRecord(response) || !isRecord(response.attributes)) {
    malformed('Panel returned invalid resource statistics.');
  }
  return normalizeResourceStats(
    response as unknown as FractalResource<ResourceAttributes>,
  );
}

export async function sendPowerSignal(
  client: PterodactylClient,
  serverUuid: string,
  signal: PowerSignal,
): Promise<void> {
  await client.post<void>(
    `/servers/${encodeURIComponent(serverUuid)}/power`,
    { signal },
    { responseType: 'none' },
  );
}

export async function getWebSocketCredentials(
  client: PterodactylClient,
  serverUuid: string,
): Promise<WebSocketCredentialsResponse> {
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/websocket`,
  );
  if (
    !isRecord(response) ||
    !isRecord(response.data) ||
    typeof response.data.token !== 'string' ||
    typeof response.data.socket !== 'string'
  ) {
    malformed('Panel returned invalid WebSocket credentials.');
  }

  let socketUrl: URL;
  try {
    socketUrl = new URL(response.data.socket);
  } catch {
    malformed('Panel returned invalid WebSocket URL.');
  }
  if (!['ws:', 'wss:'].includes(socketUrl.protocol)) {
    malformed('Panel returned unsupported WebSocket URL.');
  }

  return response as unknown as WebSocketCredentialsResponse;
}

export async function listFiles(
  client: PterodactylClient,
  serverUuid: string,
  directory: string,
): Promise<FileEntry[]> {
  return listDirectory(client, serverUuid, directory);
}

export async function getFileDownloadUrlDescription(
  client: PterodactylClient,
  serverUuid: string,
  file: string,
): Promise<SignedUrlDescription> {
  const query = new URLSearchParams({ file }).toString();
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/files/download?${query}`,
  );
  return describeSignedUrl(extractSignedUrl(response));
}

export async function getFileUploadUrlDescription(
  client: PterodactylClient,
  serverUuid: string,
): Promise<SignedUrlDescription> {
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/files/upload`,
  );
  return describeSignedUrl(extractSignedUrl(response));
}

export function describeSignedUrl(url: string): SignedUrlDescription {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    malformed('Panel returned invalid signed URL.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    malformed('Panel returned unsupported signed URL.');
  }
  const credentialKeys = [
    'token',
    'jwt',
    'signature',
    'x-amz-signature',
    'x-amz-credential',
  ];

  return {
    host: parsed.host,
    protocol: parsed.protocol.replace(':', ''),
    path: parsed.pathname,
    hasCredentialQuery: credentialKeys.some((key) => parsed.searchParams.has(key)),
  };
}

function extractSignedUrl(response: unknown): string {
  if (
    !isRecord(response) ||
    !isRecord(response.attributes) ||
    typeof response.attributes.url !== 'string'
  ) {
    malformed('Panel returned invalid signed URL response.');
  }

  return response.attributes.url;
}
