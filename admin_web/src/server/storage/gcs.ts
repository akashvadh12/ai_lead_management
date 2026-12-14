import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getDefaultBucket } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';

const UPLOAD_TTL_MS = 10 * 60 * 1000;
const DOWNLOAD_TTL_MS = 15 * 60 * 1000;

export interface SignedStorageTokenPayload {
  action: 'read' | 'write';
  storagePath: string;
  contentType?: string;
  exp: number;
}

function isEmulatorMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
}

function emulatorOrigin(): string {
  const host = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST || 'localhost';
  return `http://${host}:9195`;
}

function resolveSigningSecret(): string {
  const raw = (process.env.ENCRYPTION_MASTER_KEY ?? '').trim();
  if (raw.length >= 16) return raw;
  return 'local-emulator-master-key-do-not-use-in-prod';
}

function signStorageToken(payload: SignedStorageTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolveSigningSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyStorageToken(token: string, expectedAction: 'read' | 'write'): SignedStorageTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ApiError(403, 'FORBIDDEN', 'Invalid storage token.');
  }
  const [body, sig] = parts;
  const expectedSig = createHmac('sha256', resolveSigningSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ApiError(403, 'FORBIDDEN', 'Invalid storage token signature.');
  }

  let payload: SignedStorageTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedStorageTokenPayload;
  } catch {
    throw new ApiError(403, 'FORBIDDEN', 'Malformed storage token.');
  }

  if (
    payload.action !== expectedAction ||
    typeof payload.storagePath !== 'string' ||
    !payload.storagePath ||
    payload.storagePath.includes('..') ||
    typeof payload.exp !== 'number' ||
    Date.now() > payload.exp
  ) {
    throw new ApiError(403, 'FORBIDDEN', 'Storage URL has expired or is invalid.');
  }

  return payload;
}

export function getPublicOrigin(req: Request): string {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host')?.trim();
  if (host) {
    const scheme = proto || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
    return `${scheme}://${host}`;
  }
  return new URL(req.url).origin;
}

function isSigningUnavailableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const name = err.name || '';
  const msg = err.message || '';
  return (
    name === 'SigningError' ||
    msg.includes('client_email') ||
    msg.includes('signBlob') ||
    msg.includes('Cannot sign data')
  );
}

export async function createSignedUploadUrlForPath(
  storagePath: string,
  contentType: string,
  origin?: string,
): Promise<{ url: string; method: 'PUT' | 'POST'; expiresAt: string; storagePath: string }> {
  const expMs = Date.now() + UPLOAD_TTL_MS;
  const expiresAt = new Date(expMs).toISOString();
  const bucket = getDefaultBucket();

  if (isEmulatorMode()) {
    return {
      url: `${emulatorOrigin()}/v0/b/${encodeURIComponent(bucket.name)}/o?uploadType=media&name=${encodeURIComponent(storagePath)}`,
      method: 'POST',
      expiresAt,
      storagePath,
    };
  }

  try {
    const [url] = await bucket.file(storagePath).getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: expMs,
      contentType,
    });
    return { url, method: 'PUT', expiresAt, storagePath };
  } catch (err) {
    if (!isSigningUnavailableError(err)) throw err;
    const token = signStorageToken({
      action: 'write',
      storagePath,
      contentType,
      exp: expMs,
    });
    const base = (origin ?? '').replace(/\/$/, '');
    return {
      url: `${base}/api/v1/storage/signed?token=${encodeURIComponent(token)}`,
      method: 'PUT',
      expiresAt,
      storagePath,
    };
  }
}

export async function createSignedDownloadUrlForPath(
  storagePath: string,
  origin?: string,
): Promise<{ url: string; expiresAt: string }> {
  const expMs = Date.now() + DOWNLOAD_TTL_MS;
  const expiresAt = new Date(expMs).toISOString();
  const bucket = getDefaultBucket();

  if (isEmulatorMode()) {
    return {
      url: `${emulatorOrigin()}/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(storagePath)}?alt=media`,
      expiresAt,
    };
  }

  try {
    const [url] = await bucket.file(storagePath).getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: expMs,
    });
    return { url, expiresAt };
  } catch (err) {
    if (!isSigningUnavailableError(err)) throw err;
    const token = signStorageToken({
      action: 'read',
      storagePath,
      exp: expMs,
    });
    const base = (origin ?? '').replace(/\/$/, '');
    return {
      url: `${base}/api/v1/storage/signed?token=${encodeURIComponent(token)}`,
      expiresAt,
    };
  }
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

export async function deleteStoragePrefix(prefix: string): Promise<void> {
  const normalized = prefix.replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) return;
  await getDefaultBucket().deleteFiles({
    prefix: normalized.endsWith('/') ? normalized : `${normalized}/`,
    force: true,
  });
}

export async function downloadStorageObject(storagePath: string): Promise<{ buffer: Buffer; contentType: string }> {
  const file = getDefaultBucket().file(storagePath);
  const [[buffer], [meta]] = await Promise.all([file.download(), file.getMetadata()]);
  return { buffer, contentType: String(meta.contentType || '') };
}

export async function uploadStorageObject(
  storagePath: string,
  buffer: Buffer,
  contentType: string,
): Promise<void> {
  await getDefaultBucket().file(storagePath).save(buffer, {
    resumable: false,
    metadata: { contentType },
  });
}
