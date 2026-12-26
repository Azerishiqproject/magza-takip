import { getApps, initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function database() {
  const existing = getApps()[0];
  if (existing) return getFirestore(existing);
  const app = initializeApp(firebaseConfig);
  if (typeof window === "undefined" || process.env.NEXT_PUBLIC_DEMO_MODE === "true") return getFirestore(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (firebaseConfig.projectId?.startsWith("demo-")) connectFirestoreEmulator(db, "127.0.0.1", 8169);
  return db;
}

export const db = database();
