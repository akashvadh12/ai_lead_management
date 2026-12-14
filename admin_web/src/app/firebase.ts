'use client';

import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, initializeFirestore } from 'firebase/firestore';
import { AppConfig } from './config';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyA9ryGj3jVNcV9ei7HEeuyKJV_hMPw2iag',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'resiliencesoft-briefly-ai.firebaseapp.com',
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    (AppConfig.useEmulator ? 'demo-lead-intel' : 'resiliencesoft-briefly-ai'),
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    (AppConfig.useEmulator ? 'demo-lead-intel.appspot.com' : 'resiliencesoft-briefly-ai.firebasestorage.app'),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '20683676537',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:20683676537:web:20d992fbd048821d8f6da8',
};

export const firebaseApp = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
// Android WebViews (the app's PDF editor) often break Firestore's streaming transport; let the SDK fall back to long polling.
function createFirestore() {
  try {
    return initializeFirestore(firebaseApp, { experimentalAutoDetectLongPolling: true });
  } catch {
    return getFirestore(firebaseApp); // already initialised (Fast Refresh)
  }
}
export const firestore = createFirestore();

if (typeof window !== 'undefined' && AppConfig.useEmulator) {
  if (!(auth as unknown as { emulatorConfig?: unknown }).emulatorConfig) {
    connectAuthEmulator(auth, `http://${AppConfig.emulatorHost}:${AppConfig.emulatorPorts.auth}`, {
      disableWarnings: true,
    });
  }
  const fsInternal = firestore as unknown as { _settings?: { host?: string } };
  if (!fsInternal._settings?.host?.includes(String(AppConfig.emulatorPorts.firestore))) {
    try {
      connectFirestoreEmulator(firestore, AppConfig.emulatorHost, AppConfig.emulatorPorts.firestore);
    } catch {
      // Emulator already connected during Fast Refresh.
    }
  }
}
