import { PterodactylClient } from '@/api/client';
import { PterodactylApiError } from '@/api/errors';
import type {
  BackupAttributes,
  BackupPage,
  FractalList,
  ServerBackup,
} from '@/types/pterodactyl';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function malformed(message: string): never {
  throw new PterodactylApiError(message, 'malformed-response');
}

function normalizeBackup(attributes: BackupAttributes): ServerBackup {
  const completedAt = attributes.completed_at ?? null;
  return {
    uuid: attributes.uuid,
    name: attributes.name,
    state:
      completedAt === null
        ? 'creating'
        : attributes.is_successful
          ? 'completed'
          : 'failed',
    isSuccessful: attributes.is_successful,
    isLocked: attributes.is_locked,
    ignoredFiles: Array.isArray(attributes.ignored_files)
      ? attributes.ignored_files.filter(
          (file): file is string => typeof file === 'string',
        )
      : [],
    checksum: attributes.checksum ?? null,
    sizeBytes: Math.max(0, attributes.bytes ?? 0),
    createdAt: attributes.created_at,
    completedAt,
  };
}

function parseBackupResource(value: unknown): ServerBackup {
  if (
    !isRecord(value) ||
    !isRecord(value.attributes) ||
    typeof value.attributes.uuid !== 'string' ||
    typeof value.attributes.name !== 'string' ||
    typeof value.attributes.created_at !== 'string'
  ) {
    malformed('Panel returned invalid backup record.');
  }
  return normalizeBackup(value.attributes as unknown as BackupAttributes);
}

export async function listBackups(
  client: PterodactylClient,
  serverUuid: string,
  page = 1,
): Promise<BackupPage> {
  const query = new URLSearchParams({
    page: String(page),
    per_page: '50',
  });
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/backups?${query.toString()}`,
  );
  if (!isRecord(response) || !Array.isArray(response.data)) {
    malformed('Panel returned invalid backup list.');
  }
  const typed = response as unknown as FractalList<BackupAttributes> & {
    meta?: FractalList<BackupAttributes>['meta'] & { backup_count?: number };
  };
  const backups = typed.data.map(parseBackupResource);
  return {
    backups,
    backupCount:
      typeof typed.meta?.backup_count === 'number'
        ? typed.meta.backup_count
        : backups.filter((backup) => backup.state !== 'failed').length,
    total: typed.meta?.pagination?.total ?? backups.length,
    currentPage: typed.meta?.pagination?.current_page ?? page,
    totalPages: typed.meta?.pagination?.total_pages ?? 1,
  };
}

export interface CreateBackupInput {
  name: string;
  ignored: string;
  isLocked: boolean;
}

export async function createBackup(
  client: PterodactylClient,
  serverUuid: string,
  input: CreateBackupInput,
): Promise<ServerBackup> {
  const response = await client.post<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/backups`,
    {
      name: input.name.trim() || null,
      ignored: input.ignored || null,
      is_locked: input.isLocked,
    },
  );
  return parseBackupResource(response);
}

export async function toggleBackupLock(
  client: PterodactylClient,
  serverUuid: string,
  backupUuid: string,
): Promise<ServerBackup> {
  const response = await client.post<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/backups/${encodeURIComponent(backupUuid)}/lock`,
  );
  return parseBackupResource(response);
}

export async function deleteBackup(
  client: PterodactylClient,
  serverUuid: string,
  backupUuid: string,
): Promise<void> {
  await client.delete<void>(
    `/servers/${encodeURIComponent(serverUuid)}/backups/${encodeURIComponent(backupUuid)}`,
    { responseType: 'none' },
  );
}

export async function getBackupDownloadUrl(
  client: PterodactylClient,
  serverUuid: string,
  backupUuid: string,
): Promise<string> {
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/backups/${encodeURIComponent(backupUuid)}/download`,
  );
  if (
    !isRecord(response) ||
    !isRecord(response.attributes) ||
    typeof response.attributes.url !== 'string'
  ) {
    malformed('Panel returned invalid backup download URL.');
  }
  let url: URL;
  try {
    url = new URL(response.attributes.url);
  } catch {
    malformed('Panel returned invalid backup download URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    malformed('Panel returned unsupported backup download URL.');
  }
  return response.attributes.url;
}
