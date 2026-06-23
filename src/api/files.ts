import { PterodactylClient } from '@/api/client';
import { PterodactylApiError } from '@/api/errors';
import type {
  FileAttributes,
  FileEntry,
  FractalList,
  SignedUrlResponse,
} from '@/types/pterodactyl';
import { joinServerPath, normalizeDirectoryPath } from '@/features/files/paths';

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
    return normalizeFile(attributes, normalized);
  });
  return files.sort((left, right) => {
    if (left.isFile !== right.isFile) return left.isFile ? 1 : -1;
    return left.name.localeCompare(right.name, undefined, {
      sensitivity: 'base',
    });
  });
}

export async function readFileContent(
  client: PterodactylClient,
  serverUuid: string,
  path: string,
): Promise<string> {
  const query = new URLSearchParams({ file: path });
  return client.get<string>(
    `/servers/${encodeURIComponent(serverUuid)}/files/contents?${query.toString()}`,
    { responseType: 'text' },
  );
}

export async function writeFileContent(
  client: PterodactylClient,
  serverUuid: string,
  path: string,
  content: string,
): Promise<void> {
  const query = new URLSearchParams({ file: path });
  await client.post<void>(
    `/servers/${encodeURIComponent(serverUuid)}/files/write?${query.toString()}`,
    content,
    { contentType: 'text/plain', responseType: 'none', timeoutMs: 30_000 },
  );
}

export async function createFolder(
  client: PterodactylClient,
  serverUuid: string,
  root: string,
  name: string,
): Promise<void> {
  await client.post<void>(
    `/servers/${encodeURIComponent(serverUuid)}/files/create-folder`,
    { root, name },
    { responseType: 'none' },
  );
}

export async function renameEntry(
  client: PterodactylClient,
  serverUuid: string,
  root: string,
  from: string,
  to: string,
): Promise<void> {
  await client.put<void>(
    `/servers/${encodeURIComponent(serverUuid)}/files/rename`,
    { root, files: [{ from, to }] },
    { responseType: 'none' },
  );
}

export async function deleteEntries(
  client: PterodactylClient,
  serverUuid: string,
  root: string,
  files: string[],
): Promise<void> {
  await client.post<void>(
    `/servers/${encodeURIComponent(serverUuid)}/files/delete`,
    { root, files },
    { responseType: 'none' },
  );
}

export async function compressEntries(
  client: PterodactylClient,
  serverUuid: string,
  root: string,
  files: string[],
): Promise<FileEntry> {
  const response = await client.post<unknown>(
    `/servers/${encodeURIComponent(serverUuid)}/files/compress`,
    { root, files },
    { timeoutMs: 60_000 },
  );
  if (!isRecord(response) || !isRecord(response.attributes)) {
    malformed('Panel returned invalid archive result.');
  }
  return normalizeFile(
    response.attributes as unknown as FileAttributes,
    root,
  );
}

export async function decompressEntry(
  client: PterodactylClient,
  serverUuid: string,
  root: string,
  file: string,
): Promise<void> {
  await client.post<void>(
    `/servers/${encodeURIComponent(serverUuid)}/files/decompress`,
    { root, file },
    { responseType: 'none', timeoutMs: 300_000 },
  );
}

async function getSignedUrl(
  client: PterodactylClient,
  path: string,
): Promise<string> {
  const response = await client.get<unknown>(path);
  if (
    !isRecord(response) ||
    !isRecord(response.attributes) ||
    typeof response.attributes.url !== 'string'
  ) {
    malformed('Panel returned invalid signed URL response.');
  }
  const url = response.attributes.url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    malformed('Panel returned invalid signed URL.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    malformed('Panel returned unsupported signed URL.');
  }
  return (response as unknown as SignedUrlResponse).attributes.url;
}

export function getDownloadUrl(
  client: PterodactylClient,
  serverUuid: string,
  file: string,
): Promise<string> {
  const query = new URLSearchParams({ file });
  return getSignedUrl(
    client,
    `/servers/${encodeURIComponent(serverUuid)}/files/download?${query.toString()}`,
  );
}

export function getUploadUrl(
  client: PterodactylClient,
  serverUuid: string,
): Promise<string> {
  return getSignedUrl(
    client,
    `/servers/${encodeURIComponent(serverUuid)}/files/upload`,
  );
}
