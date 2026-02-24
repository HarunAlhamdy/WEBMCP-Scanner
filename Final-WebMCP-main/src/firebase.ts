/**
 * Firebase config for Realtime Database (stats counter).
 * Uses andventure-map project. Override with VITE_FIREBASE_* in .env if needed.
 */

import { initializeApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

const config = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ?? 'AIzaSyAPtL8HNtHXsCV7_7wdKfmYyFEdxKRhwIM',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ?? 'andventure-map.firebaseapp.com',
  databaseURL: (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined) ?? 'https://andventure-map-default-rtdb.firebaseio.com',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ?? 'andventure-map',
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ?? 'andventure-map.firebasestorage.app',
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ?? '714048691565',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ?? '1:714048691565:web:2715a2636c7d69cef54e64',
};

let db: Database | null = null;
if (config.apiKey && config.databaseURL) {
  try {
    const app = initializeApp(config);
    db = getDatabase(app);
  } catch {
    db = null;
  }
}

export { db };
