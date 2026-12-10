import 'server-only';
import { getDefaultBucket } from '../firebase/admin.ts';

const UPLOAD_TTL_MS = 10 * 60 * 1000;
const DOWNLOAD_TTL_MS = 15 * 60 * 1000;

function isEmulatorMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
}

function emulatorOrigin(): string {
  const host = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST || 'localhost';
  return `http://${host}:9195`;
}

export async function createSignedUploadUrlForPath(
  storagePath: string,
  contentType: string,
): Promise<{ url: string; method: 'PUT' | 'POST'; expiresAt: string; storagePath: string }> {
  const expiresAt = new Date(Date.now() + UPLOAD_TTL_MS).toISOString();
  const bucket = getDefaultBucket();

  if (isEmulatorMode()) {
    return {
      url: `${emulatorOrigin()}/v0/b/${encodeURIComponent(bucket.name)}/o?uploadType=media&name=${encodeURIComponent(storagePath)}`,
      method: 'POST',
      expiresAt,
      storagePath,
    };
  }

  const [url] = await bucket.file(storagePath).getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + UPLOAD_TTL_MS,
    contentType,
  });

  return { url, method: 'PUT', expiresAt, storagePath };
}

export async function createSignedDownloadUrlForPath(
  storagePath: string,
): Promise<{ url: string; expiresAt: string }> {
  const expiresAt = new Date(Date.now() + DOWNLOAD_TTL_MS).toISOString();
  const bucket = getDefaultBucket();

  if (isEmulatorMode()) {
    return {
      url: `${emulatorOrigin()}/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(storagePath)}?alt=media`,
      expiresAt,
    };
  }

  const [url] = await bucket.file(storagePath).getSignedUrl({
    version: 'v4',
    action: 'read',
    expires: Date.now() + DOWNLOAD_TTL_MS,
  });

  return { url, expiresAt };
}

export async function verifyUploadedObject(
  storagePath: string,
): Promise<{ exists: boolean; sizeBytes: number; contentType: string }> {
  const file = getDefaultBucket().file(storagePath);
  const [exists] = await file.exists();
  if (!exists) {
    return { exists: false, sizeBytes: 0, contentType: '' };
  }
  const [meta] = await file.getMetadata();
  return {
    exists: true,
    sizeBytes: Number(meta.size || 0),
    contentType: String(meta.contentType || ''),
  };
}

export async function deleteStorageObject(storagePath: string): Promise<void> {
  await getDefaultBucket().file(storagePath).delete({ ignoreNotFound: true });
}

export async function downloadStorageObject(storagePath: string): Promise<{ buffer: Buffer; contentType: string }> {
  const file = getDefaultBucket().file(storagePath);
  const [[buffer], [meta]] = await Promise.all([file.download(), file.getMetadata()]);
  return { buffer, contentType: String(meta.contentType || '') };
}
