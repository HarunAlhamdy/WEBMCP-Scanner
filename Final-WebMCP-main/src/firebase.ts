/**
 * Firebase config for Realtime Database (stats counter) and App Check (SMART scan).
 * Project: webmcpscan (dedicated). Override with VITE_FIREBASE_* in .env if needed.
 */

import { initializeApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';
import { initializeAppCheck, getToken, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';

const config = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ?? 'AIzaSyAkb3_TECTAzTOI7ONd6M4sn9Fb_oKKcJ4',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ?? 'webmcpscan-8b14c.firebaseapp.com',
  databaseURL: (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined) ?? 'https://webmcpscan-default-rtdb.firebaseio.com',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ?? 'webmcpscan',
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ?? 'webmcpscan.firebasestorage.app',
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ?? '377951100435',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ?? '1:377951100435:web:4671d6abf4db05f0e4e9e6',
};

let db: Database | null = null;
let appCheck: AppCheck | null = null;

if (config.apiKey && config.databaseURL) {
  try {
    const app = initializeApp(config);
    db = getDatabase(app);

    const recaptchaSiteKey = (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined) ?? '';
    if (recaptchaSiteKey) {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(recaptchaSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
  } catch {
    db = null;
  }
}

/** Records a sponsor click via API (no UI). Call on sponsor link click. */
export function recordSponsorClick(sponsorId: string): void {
  const url = '/api/sponsor-click';
  const body = JSON.stringify({ sponsorId });
  if (navigator.sendBeacon) {
    const ok = navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    if (!ok) fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } else {
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
}

/** Returns App Check token for SMART scans, or null if App Check is not configured or token fetch fails. */
export async function getAppCheckToken(forceRefresh: boolean = false): Promise<string | null> {
  if (!appCheck) return null;
  try {
    const { token } = await getToken(appCheck, forceRefresh);
    return token;
  } catch {
    return null;
  }
}

export { db };
