import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

export interface ChatWaveFirebaseConfig extends FirebaseOptions {
  useEmulators?: boolean;
}

export interface ChatWaveFirebaseClients {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  rtdb: Database;
  storage: FirebaseStorage;
}

let cachedClients: ChatWaveFirebaseClients | null = null;
let emulatorsConnected = false;

export function readFirebaseConfigFromEnv(): ChatWaveFirebaseConfig {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'demo-chatwave.firebaseapp.com',
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-chatwave',
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'demo-chatwave.appspot.com',
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:000000000000:web:chatwave',
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || 'http://127.0.0.1:9000/?ns=demo-chatwave-default-rtdb',
    useEmulators: process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true',
  };
}

/**
 * SSR-safe Firebase client initializer.
 * This package is the ONLY module in the monorepo allowed to import Firebase SDKs.
 */
export function getFirebaseClients(
  config: ChatWaveFirebaseConfig = readFirebaseConfigFromEnv()
): ChatWaveFirebaseClients {
  if (typeof window === 'undefined') {
    throw new Error('getFirebaseClients() must only be called in the browser.');
  }
  if (cachedClients) return cachedClients;

  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const rtdb = getDatabase(app);
  const storage = getStorage(app);

  if (config.useEmulators && !emulatorsConnected) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectDatabaseEmulator(rtdb, '127.0.0.1', 9000);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
    emulatorsConnected = true;
  }

  cachedClients = { app, auth, db, rtdb, storage };
  return cachedClients;
}

export * from './auth.js';
export * from './profiles.js';
export * from './chats.js';
export * from './presence.js';
export * from './callsAndStories.js';
export * from '@chatwave/shared';
