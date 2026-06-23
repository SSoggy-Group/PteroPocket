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
}}
// TODO: Complete implementation of src/features/files/transfers.ts