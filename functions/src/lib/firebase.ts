import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const defaultBucket =
  process.env.FIREBASE_STORAGE_BUCKET || "resiliencesoft-briefly-ai.firebasestorage.app";

if (getApps().length === 0) {
  initializeApp({ storageBucket: defaultBucket });
}

export const auth = getAuth();
export const firestore = getFirestore();
export const storage = getStorage();
export const getDefaultBucket = () => storage.bucket(defaultBucket);
