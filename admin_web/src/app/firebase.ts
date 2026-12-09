'use client';

import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { AppConfig } from './config';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyA8oOvnq_tWPvkNwHsp4FGZUyxi7o_k838',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'ai-lead-management-14396.firebaseapp.com',
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    (AppConfig.useEmulator ? 'demo-lead-intel' : 'ai-lead-management-14396'),
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    (AppConfig.useEmulator ? 'demo-lead-intel.appspot.com' : 'ai-lead-management-14396.firebasestorage.app'),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '919373959224',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:919373959224:web:e7f415d87e83c83a7756cd',
};

export const firebaseApp = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

if (typeof window !== 'undefined' && AppConfig.useEmulator && !(auth as unknown as { emulatorConfig?: unknown }).emulatorConfig) {
  connectAuthEmulator(auth, `http://${AppConfig.emulatorHost}:${AppConfig.emulatorPorts.auth}`, {
    disableWarnings: true,
  });
}
