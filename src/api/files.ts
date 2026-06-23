import { PterodactylClient } from '@/api/client';
import { PterodactylApiError } from '@/api/errors';
import type {
import { joinServerPath, normalizeDirectoryPath } from '@/features/files/paths';
  FileAttributes,
  FileEntry,
  FractalList,
  SignedUrlResponse,
} from '@/types/pterodactyl';

const EDITABLE_SOFT_LIMIT = 1024 * 1024;
const archiveExtensions = [
  '.zip',
  '.tar',
  '.tar.gz',
  '.tgz',
  '.gz',
  '.bz2',
  '.7z',
  '.rar',
];

function malformed(message: string): never {
  throw new PterodactylApiError(message, 'malformed-response');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeFile(
  attributes: FileAttributes,
  directory: string,
): FileEntry {
  const parentPath = normalizeDirectoryPath(directory);
  const path = joinServerPath(parentPath, attributes.name);
  const mimeType = attributes.mimetype ?? 'application/octet-stream';
  const lowerName = attributes.name.toLowerCase();
  const size = Math.max(0, attributes.size ?? 0);
  const isFile = attributes.is_file !== false;

  return {
    path,
    parentPath,
    name: attributes.name,
    size,
    isFile,
    isSymlink: attributes.is_symlink === true,
    mimeType,
    mode: attributes.mode ?? '',
    modeBits: attributes.mode_bits ?? '',
    createdAt: attributes.created_at ?? null,
    modifiedAt: attributes.modified_at ?? null,
    isArchive:
      isFile && archiveExtensions.some((extension) => lowerName.endsWith(extension)),
    isLikelyEditable:
      isFile &&
      size <= EDITABLE_SOFT_LIMIT &&
      (mimeType.startsWith('text/') ||
        mimeType.includes('json') ||
        mimeType.includes('xml') ||
        mimeType.includes('yaml') ||
        /\.(txt|log|json|ya?ml|toml|ini|cfg|conf|properties|env|xml|html?|css|js|jsx|ts|tsx|md|sh|py|php|java|go|rs)$/i.test(
          attributes.name,
        )),
  };
}

export async function listDirectory(
  client: PterodactylClient,
  serverUuid: string,
  directory: string,
): Promise<FileEntry[]> {
  const normalized = normalizeDirectoryPath(directory);
  const query = new URLSearchParams({ directory: normalized });
  const response = await client.get<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/files/list?${query.toString()}`,
  );
  if (!isRecord(response) || !Array.isArray(response.data)) {
    malformed('Panel returned invalid file list.');
  }

  const typed = response as unknown as FractalList<FileAttributes>;
  const files = typed.data.map(({ attributes }) => {
    if (!attributes || typeof attributes.name !== 'string') {
      malformed('Panel returned invalid file record.');
    }
}}
// TODO: Complete implementation of src/api/files.ts