import 'server-only';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDataConnect } from 'firebase-admin/data-connect';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const useEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
const emulatorHost = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST || 'localhost';

if (useEmulator) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= `${emulatorHost}:9095`;
  process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= `${emulatorHost}:9195`;
  process.env.FIRESTORE_EMULATOR_HOST ??= `${emulatorHost}:8095`;
  process.env.DATA_CONNECT_EMULATOR_HOST ??= `${emulatorHost}:9399`;
}

const projectId =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
  process.env.FIREBASE_PROJECT_ID ||
  (useEmulator ? 'demo-lead-intel' : 'resiliencesoft-briefly-ai');

const storageBucket =
  process.env.FIREBASE_STORAGE_BUCKET ||
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  (useEmulator ? 'demo-lead-intel.appspot.com' : `${projectId}.firebasestorage.app`);

// Hosts outside Google Cloud (e.g. Vercel) have no default credentials, so they pass the
// service account key JSON in FIREBASE_SERVICE_ACCOUNT.
const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;

const adminApp = getApps().length
  ? getApps()[0]!
  : initializeApp({
      projectId,
      storageBucket,
      ...(serviceAccount ? { credential: cert(JSON.parse(serviceAccount)) } : {}),
    });

export const adminAuth = getAuth(adminApp);
export const adminFirestore = getFirestore(adminApp);
export const adminStorage = getStorage(adminApp);
export const adminDataConnect = getDataConnect(
  {
    serviceId: process.env.DATACONNECT_SERVICE_ID || 'resiliencesoft-briefly-ai-service',
    location: process.env.DATACONNECT_LOCATION || 'us-central1',
    connector: 'default',
  },
  adminApp,
);

export function getDefaultBucket() {
  return adminStorage.bucket(storageBucket);
}

export async function gqlRead<TData>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<TData> {
  const res = await adminDataConnect.executeGraphqlRead<TData, Record<string, unknown>>(query, {
    variables: variables ?? {},
  });
  return res.data;
}

export async function gqlWrite<TData>(
  mutation: string,
  variables?: Record<string, unknown>,
): Promise<TData> {
  const res = await adminDataConnect.executeGraphql<TData, Record<string, unknown>>(mutation, {
    variables: variables ?? {},
  });
  return res.data;
}

// The first Data Connect call of a process pays for the access-token mint and
// the TLS connection (about 2s from India); later calls cost about 0.3s each.
// Pay that once at startup instead of on the first user request.
type WarmupGlobal = typeof globalThis & { __brieflyDcWarm?: boolean };
if (!(globalThis as WarmupGlobal).__brieflyDcWarm && process.env.NODE_ENV !== 'test') {
  (globalThis as WarmupGlobal).__brieflyDcWarm = true;
  void adminDataConnect
    .executeGraphqlRead('query Warmup { userProfile(key: { uid: "__warmup__" }) { uid } }', { variables: {} })
    .catch(() => undefined);
}

// ensureUserProfileRow is an idempotent upsert that several endpoints call on
// every request. Do it once per user every few minutes, and share the call
// between requests that arrive together (the app fires about ten at launch).
const ENSURE_PROFILE_TTL_MS = 5 * 60_000;
type EnsureGlobal = typeof globalThis & {
  __brieflyEnsured?: Map<string, { until: number; pending?: Promise<void> }>;
};

export async function ensureUserProfileRow(
  uid: string,
  info: { email?: string; name?: string },
): Promise<void> {
  const email = (info.email || '').toLowerCase();
  const name = info.name || info.email?.split('@')[0] || 'User';
  const g = globalThis as EnsureGlobal;
  const cache = (g.__brieflyEnsured ??= new Map());
  const key = `${uid}\u0000${email}\u0000${name}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit?.pending) return hit.pending;
  if (hit && hit.until > now) return;
  if (cache.size > 2000) cache.clear();
  const pending = gqlWrite(
    `mutation EnsureUser($uid: String!, $email: String!, $name: String!) {
      userProfile_upsert(data: { uid: $uid, email: $email, name: $name, status: "active" })
    }`,
    { uid, email, name },
  ).then(
    () => {
      cache.set(key, { until: Date.now() + ENSURE_PROFILE_TTL_MS });
    },
    (error) => {
      cache.delete(key);
      throw error;
    },
  );
  cache.set(key, { until: 0, pending });
  return pending;
}
