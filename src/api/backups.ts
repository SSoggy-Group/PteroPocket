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
// TODO: Complete implementation of src/api/backups.ts