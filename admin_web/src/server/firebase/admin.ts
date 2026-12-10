import 'server-only';
import { getApps, initializeApp } from 'firebase-admin/app';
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

const adminApp = getApps().length
  ? getApps()[0]!
  : initializeApp({
      projectId,
      storageBucket,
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

export async function ensureUserProfileRow(
  uid: string,
  info: { email?: string; name?: string },
): Promise<void> {
  await gqlWrite(
    `mutation EnsureUser($uid: String!, $email: String!, $name: String!) {
      userProfile_upsert(data: { uid: $uid, email: $email, name: $name, status: "active" })
    }`,
    {
      uid,
      email: (info.email || '').toLowerCase(),
      name: info.name || info.email?.split('@')[0] || 'User',
    },
  );
}
