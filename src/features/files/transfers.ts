import * as DocumentPicker from 'expo-document-picker';
import { File, Paths, UploadType } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { PterodactylClient } from '@/api/client';
import { getDownloadUrl, getUploadUrl } from '@/api/files';
import { PterodactylApiError } from '@/api/errors';

export interface PickedUpload {
  name: string;
  uri: string;
  mimeType: string;
  size: number | null;
}

export async function pickUploadFile(): Promise<PickedUpload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
    base64: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  return {
    name: asset.name,
    uri: asset.uri,
    mimeType: asset.mimeType ?? 'application/octet-stream',
    size: asset.size ?? null,
  };
}

export async function uploadPickedFile(
  client: PterodactylClient,
  serverUuid: string,
  directory: string,
  picked: PickedUpload,
  onProgress: (sent: number, total: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const signedUrl = await getUploadUrl(client, serverUuid);
  const uploadUrl = new URL(signedUrl);
  uploadUrl.searchParams.set('directory', directory);
  const file = new File(picked.uri);
  const result = await file.upload(uploadUrl.toString(), {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'files',
    mimeType: picked.mimeType,
    onProgress: ({ bytesSent, totalBytes }) =>
      onProgress(bytesSent, totalBytes),
    sessionType: 'foreground',
    signal,
  });
  if (result.status < 200 || result.status >= 300) {
    throw new PterodactylApiError(
      `Upload failed with HTTP ${result.status}.`,
      result.status === 413 ? 'validation' : 'unknown',
      result.status,
    );
  }
}

export async function downloadAndShareFile(
  client: PterodactylClient,
  serverUuid: string,
  remotePath: string,
  fileName: string,
  onProgress: (written: number, total: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const signedUrl = await getDownloadUrl(client, serverUuid, remotePath);
  await downloadSignedUrlAndShare(
    signedUrl,
    fileName,
    onProgress,
    signal,
  );
}

export async function downloadSignedUrlAndShare(
  signedUrl: string,
  fileName: string,
  onProgress: (written: number, total: number) => void,
  signal: AbortSignal,
): Promise<void> {
  if (process.env.EXPO_OS === 'web') {
    throw new PterodactylApiError(
      'Secure file export is available on iOS and Android.',
      'unknown',
    );
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new PterodactylApiError(
      'Device sharing is unavailable.',
      'unknown',
    );
  }

  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, '_') || 'download';
  const destination = new File(
    Paths.cache,
    `pteropocket-${Date.now()}-${safeName}`,
  );

  try {
    const downloaded = await File.downloadFileAsync(signedUrl, destination, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress(bytesWritten, totalBytes),
      signal,
    });
    await Sharing.shareAsync(downloaded.uri, {
      dialogTitle: `Export ${fileName}`,
      mimeType: downloaded.type || undefined,
    });
  } finally {
    if (destination.exists) destination.delete();
  }
}
