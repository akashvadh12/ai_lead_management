import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

import { AppConfig } from './config';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyA8oOvnq_tWPvkNwHsp4FGZUyxi7o_k838',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'ai-lead-management-14396.firebaseapp.com',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    (AppConfig.useEmulator ? 'demo-lead-intel' : 'ai-lead-management-14396'),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'ai-lead-management-14396.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '919373959224',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:919373959224:web:e7f415d87e83c83a7756cd',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const functions = getFunctions(firebaseApp, AppConfig.functionsRegion);

if (AppConfig.useEmulator) {
  const host = AppConfig.emulatorHost;
  connectAuthEmulator(auth, `http://${host}:${AppConfig.emulatorPorts.auth}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, host, AppConfig.emulatorPorts.firestore);
  connectFunctionsEmulator(functions, host, AppConfig.emulatorPorts.functions);
}
