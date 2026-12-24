/**
 * Firebase Cloud Function: WebMCP Scan API + Stats API
 * POST /api/scan - run scan (rate limited: 10 per 15 min per IP)
 * GET /api/stats - get visits and scans counts
 * POST /api/stats/visit - increment visits
 * POST /api/stats/scan - increment scans (body: { count: number })
 */

import * as crypto from 'crypto';
import * as functions from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as admin from 'firebase-admin';
import { getAppCheck } from 'firebase-admin/app-check';
import { getStorage } from 'firebase-admin/storage';
import * as cheerio from 'cheerio';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { lookup as dnsLookup } from 'dns/promises';
import * as net from 'net';
import { pipeline } from 'stream/promises';
import { submitSurveyResponse, getPublicSurveyStats, publicAggregatesToCsv } from './survey';
import { callLocalSmartModel, LOCAL_SMART_MODEL, notesForFailingChecks, ollamaConfigured, parseSmartJson } from './smartLocal';
import {
  analyzeExtensions,
  mergePillarsWithLegacy,
  smartPromptGuardrails,
  validateSmartRecommendations,
} from '../vendor/scanner-core';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.database();
const STATS_PATH = 'webmcp/stats';
const RATE_LIMIT_PATH = 'webmcp/ratelimit';
const LEADERBOARD_PATH = 'webmcp/leaderboard_v3';
const SMART_LIMIT_PATH = 'webmcp/smartlimit';
const LICENSES_USED_PATH = 'webmcp/licenses_used';
const SALE_DOWNLOAD_PATH = 'webmcp/dl_sale';
/** Internal counter only: successful MSI streams (Firebase Console / Admin). Not in any public API. */
const INTERNAL_INSTALL_STREAM_PATH = 'webmcp/internal/install_stream_ok';
/** Max GET /download-installer requests per IP per 15 min (anti brute-force / spam). */
const DOWNLOAD_IP_MAX = 40;
/** Max signed-URL generations per Gumroad sale per 24h (reduces link sharing abuse). */
const DOWNLOAD_PER_SALE_MAX = 15;
const SALE_DOWNLOAD_WINDOW_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_MAX = 10;
const SMART_RATE_LIMIT_MAX = 2;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
/** Drop rate-limit DB rows not touched in this long (scheduled prune). */
const RATE_LIMIT_DATA_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_REDIRECTS = 5;
const ALLOWED_WEB_HOSTS = new Set([
  'webmcpscan.com',
  'www.webmcpscan.com',
  'webmcpscanner.com',
  'www.webmcpscanner.com',
  'webmcpscan.web.app',
  'webmcpscan-8b14c.web.app',
  'webmcpscan-8b14c.firebaseapp.com',
  'webmcpscan-app.web.app',
  'webmcpscan-app.firebaseapp.com',
  'localhost',
  '127.0.0.1',
]);

function normalizeHost(host: string): string {
  let out = host.trim().toLowerCase();
  if (out.includes(',')) out = out.split(',')[0].trim();
  if (out.includes(':')) out = out.split(':')[0].trim();
  return out;
}

function hostFromUrlHeader(value: string): string | null {
  try {
    return normalizeHost(new URL(value).hostname);
  } catch {
    return null;
  }
}

function isAllowedWebRequest(req: functions.https.Request): boolean {
  const hostHeader = req.headers.host ? normalizeHost(String(req.headers.host)) : null;
  const forwardedHost = req.headers['x-forwarded-host'] ? normalizeHost(String(req.headers['x-forwarded-host'])) : null;
  const originHost = req.headers.origin ? hostFromUrlHeader(String(req.headers.origin)) : null;
  const refererHost = req.headers.referer ? hostFromUrlHeader(String(req.headers.referer)) : null;
  return [hostHeader, forwardedHost, originHost, refererHost].some((h) => !!h && ALLOWED_WEB_HOSTS.has(h));
}

function getClientIp(req: functions.https.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).trim();
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 32);
}

/** Per-IP limit for installer download endpoint (all outcomes). */
async function checkDownloadIpBurstLimit(ip: string): Promise<boolean> {
  const ref = db.ref(`${RATE_LIMIT_PATH}/${hashIp(ip + ':dl_inst')}`);
  const result = await ref.transaction((cur) => {
    const now = Date.now();
    const data = cur ?? { count: 0, windowStart: now };
    const windowStart = typeof data.windowStart === 'number' ? data.windowStart : now;
    const count = typeof data.count === 'number' ? data.count : 0;
    if (now - windowStart >= RATE_LIMIT_WINDOW_MS) {
      return { count: 1, windowStart: now };
    }
    if (count >= DOWNLOAD_IP_MAX) {
      return undefined;
    }
    return { count: count + 1, windowStart };
  });
  return result.committed;
}

/** After Gumroad verifies sale: cap how often we mint signed URLs for that purchase (24h rolling). */
async function consumeSaleDownloadSlot(saleId: string): Promise<boolean> {
  const h = crypto.createHash('sha256').update(saleId).digest('hex').slice(0, 32);
  const ref = db.ref(`${SALE_DOWNLOAD_PATH}/${h}`);
  const result = await ref.transaction((cur) => {
    const now = Date.now();
    const data = cur ?? { count: 0, windowStart: now };
    const windowStart = typeof data.windowStart === 'number' ? data.windowStart : now;
    const count = typeof data.count === 'number' ? data.count : 0;
    if (now - windowStart >= SALE_DOWNLOAD_WINDOW_MS) {
      return { count: 1, windowStart: now };
    }
    if (count >= DOWNLOAD_PER_SALE_MAX) {
      return undefined;
    }
    return { count: count + 1, windowStart };
  });
  return result.committed;
}

function hashUrl(url: string): string {
  try {
    const normalized = new URL(url).href.split('#')[0];
    return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 32);
  } catch {
    return crypto.createHash('sha256').update(url).digest('hex').slice(0, 32);
  }
}

/** Normalize URL to origin (scheme + host + port). Strips www., lowercases host. example.com, www.Example.COM, Example.com/path all map to one entry. */
function normalizeToOrigin(url: string): string {
  try {
    const u = new URL(url);
    let host = u.hostname.toLowerCase();
    if (host.startsWith('www.')) {
      host = host.slice(4);
    }
    const port = u.port && !['80', '443'].includes(u.port) ? ':' + u.port : '';
    return `${u.protocol}//${host}${port}`;
  } catch {
    return url;
  }
}

interface LeaderboardRecord {
  url: string;
  totalScore: number;
  scannedAt: number;
  scanType: 'regular' | 'advanced' | 'smart';
}

type ScanType = 'regular' | 'advanced' | 'smart';

/**
 * Leaderboard is partitioned by scan type. Each record stores scanType and lives under
 * leaderboard_v3/{scanType}/{hash}. Regular/Advanced/SMART leaderboards only show scans
 * performed with that exact scan type.
 */
async function upsertLeaderboard(url: string, totalScore: number, scanType: ScanType): Promise<void> {
  try {
    const origin = normalizeToOrigin(url);
    const key = hashUrl(origin);
    const ref = db.ref(`${LEADERBOARD_PATH}/${scanType}/${key}`);
    const record: LeaderboardRecord = { url: origin, totalScore, scannedAt: Date.now(), scanType };
    await ref.transaction((cur) => {
      const existing = cur as Partial<LeaderboardRecord> | null;
      if (existing) {
        const existingScore = typeof existing.totalScore === 'number' ? existing.totalScore : 0;
        const existingUrl = typeof existing.url === 'string' ? normalizeToOrigin(existing.url) : origin;
        const hasValidScanType = existing.scanType === 'regular' || existing.scanType === 'advanced' || existing.scanType === 'smart';
        // Backfill legacy rows missing scanType even when score is not improved.
        if (!hasValidScanType) {
          return {
            url: existingUrl,
            totalScore: existingScore,
            scannedAt: typeof existing.scannedAt === 'number' ? existing.scannedAt : Date.now(),
            scanType,
          } as LeaderboardRecord;
        }
        // If a mismatched typed row exists in this bucket, overwrite it with the current scan.
        if (existing.scanType !== scanType) return record;
        if (totalScore <= existingScore) return undefined;
      }
      return record;
    });
  } catch (e) {
    console.warn('Leaderboard upsert failed:', e);
  }
}

/** Merges duplicates by canonical origin. Keeps best score per site and enforces strict scanType per leaderboard bucket. */
async function pruneAndDedupeLeaderboard(scanType: ScanType): Promise<void> {
  try {
    const ref = db.ref(`${LEADERBOARD_PATH}/${scanType}`);
    const snap = await ref.once('value');
    const val = snap.val();
    if (!val || typeof val !== 'object') return;

    const byOrigin = new Map<string, LeaderboardRecord>();
    for (const v of Object.values(val)) {
      const r = v as Partial<LeaderboardRecord> | null;
      if (!r || typeof r.url !== 'string' || typeof r.totalScore !== 'number' || typeof r.scannedAt !== 'number') continue;
      // Strict isolation by scan type; legacy rows missing scanType are treated as current bucket and backfilled.
      const recordScanType = r.scanType ?? scanType;
      if (recordScanType !== scanType) continue;
      const origin = normalizeToOrigin(r.url);
      const candidate: LeaderboardRecord = { url: origin, totalScore: r.totalScore, scannedAt: r.scannedAt, scanType };
      const existing = byOrigin.get(origin);
      if (!existing || candidate.totalScore > existing.totalScore) {
        byOrigin.set(origin, candidate);
      }
    }

    const targetByKey = new Map<string, LeaderboardRecord>();
    for (const [origin, record] of byOrigin.entries()) {
      targetByKey.set(hashUrl(origin), record);
    }

    const updates: Record<string, LeaderboardRecord | null> = {};
    for (const [key, record] of targetByKey.entries()) {
      updates[key] = record;
    }
    for (const key of Object.keys(val)) {
      if (!targetByKey.has(key)) updates[key] = null;
    }
    await ref.update(updates);
  } catch (e) {
    console.warn('Leaderboard prune failed:', e);
  }
}

async function getTopScores(scanType: ScanType, limit: number = 20): Promise<LeaderboardRecord[]> {
  try {
    await pruneAndDedupeLeaderboard(scanType);
    const ref = db.ref(`${LEADERBOARD_PATH}/${scanType}`);
    const snap = await ref.once('value');
    const val = snap.val();
    if (!val || typeof val !== 'object') return [];
    const records: LeaderboardRecord[] = [];
    for (const v of Object.values(val)) {
      const r = v as Partial<LeaderboardRecord> | null;
      if (!r || typeof r.url !== 'string' || typeof r.totalScore !== 'number' || typeof r.scannedAt !== 'number') continue;
      if (r.scanType !== scanType) continue; // Strict: only records explicitly tagged with this scan type
      const origin = normalizeToOrigin(r.url);
      records.push({ url: origin, totalScore: r.totalScore, scannedAt: r.scannedAt, scanType });
    }
    const byOrigin = new Map<string, LeaderboardRecord>();
    for (const r of records) {
      const origin = normalizeToOrigin(r.url);
      const existing = byOrigin.get(origin);
      if (!existing || r.totalScore > existing.totalScore) byOrigin.set(origin, { ...r, url: origin, scanType });
    }
    return Array.from(byOrigin.values())
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit);
  } catch (e) {
    console.warn('Leaderboard fetch failed:', e);
    return [];
  }
}

/** Returns true if under limit (check only; does not increment). Failed scans do not consume quota. */
async function checkScanRateLimit(ip: string): Promise<boolean> {
  const key = hashIp(ip);
  const ref = db.ref(`${RATE_LIMIT_PATH}/${key}`);
  const snap = await ref.once('value');
  const data = snap.val();
  const now = Date.now();
  const windowStart = typeof data?.windowStart === 'number' ? data.windowStart : now;
  const count = typeof data?.count === 'number' ? data.count : 0;
  if (now - windowStart >= RATE_LIMIT_WINDOW_MS) return true;
  return count < RATE_LIMIT_MAX;
}

/** Increment scan rate limit. Call only when scan succeeds. */
async function incrementScanRateLimit(ip: string): Promise<void> {
  const key = hashIp(ip);
  const ref = db.ref(`${RATE_LIMIT_PATH}/${key}`);
  await ref.transaction((cur) => {
    const now = Date.now();
    const data = cur ?? { count: 0, windowStart: now };
    const windowStart = typeof data.windowStart === 'number' ? data.windowStart : now;
    const count = typeof data.count === 'number' ? data.count : 0;
    if (now - windowStart >= RATE_LIMIT_WINDOW_MS) {
      return { count: 1, windowStart: now };
    }
    return { count: count + 1, windowStart };
  });
}

/** Returns true if under limit (check only; does not increment). Failed scans do not consume quota. */
async function checkSmartRateLimit(ip: string): Promise<boolean> {
  const key = hashIp(ip);
  const ref = db.ref(`${SMART_LIMIT_PATH}/${key}`);
  const snap = await ref.once('value');
  const data = snap.val();
  const today = new Date().toISOString().slice(0, 10);
  const storedDate = typeof data?.date === 'string' ? data.date : '';
  const count = typeof data?.count === 'number' ? data.count : 0;
  if (storedDate !== today) return true;
  return count < SMART_RATE_LIMIT_MAX;
}

/** Increment SMART rate limit. Call only when scan succeeds. */
async function incrementSmartRateLimit(ip: string): Promise<void> {
  const key = hashIp(ip);
  const ref = db.ref(`${SMART_LIMIT_PATH}/${key}`);
  const today = new Date().toISOString().slice(0, 10);
  await ref.transaction((cur) => {
    const data = cur ?? { count: 0, date: '' };
    const storedDate = typeof data.date === 'string' ? data.date : '';
    const count = typeof data.count === 'number' ? data.count : 0;
    if (storedDate !== today) return { count: 1, date: today };
    return { count: count + 1, date: today };
  });
}

const PRUNE_CHUNK = 400;

async function removeKeysInChunks(basePath: string, keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += PRUNE_CHUNK) {
    const batch = keys.slice(i, i + PRUNE_CHUNK);
    const updates: Record<string, null> = {};
    for (const k of batch) updates[k] = null;
    await db.ref(basePath).update(updates);
  }
}

/** Remove stale rate-limit rows (older than ~1 day). Enforcement re-creates rows on next request. */
async function pruneStaleRateLimitData(): Promise<{ ratelimit: number; smartlimit: number; dlSale: number }> {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const out = { ratelimit: 0, smartlimit: 0, dlSale: 0 };

  const rlSnap = await db.ref(RATE_LIMIT_PATH).once('value');
  const rlVal = rlSnap.val() as Record<string, { windowStart?: number }> | null;
  if (rlVal && typeof rlVal === 'object') {
    const stale: string[] = [];
    for (const [key, raw] of Object.entries(rlVal)) {
      const ws = typeof raw?.windowStart === 'number' ? raw.windowStart : null;
      if (ws !== null && now - ws > RATE_LIMIT_DATA_TTL_MS) stale.push(key);
    }
    if (stale.length) {
      await removeKeysInChunks(RATE_LIMIT_PATH, stale);
      out.ratelimit = stale.length;
    }
  }

  const smSnap = await db.ref(SMART_LIMIT_PATH).once('value');
  const smVal = smSnap.val() as Record<string, { date?: string }> | null;
  if (smVal && typeof smVal === 'object') {
    const stale: string[] = [];
    for (const [key, raw] of Object.entries(smVal)) {
      const d = typeof raw?.date === 'string' ? raw.date : '';
      if (d && d !== today) stale.push(key);
    }
    if (stale.length) {
      await removeKeysInChunks(SMART_LIMIT_PATH, stale);
      out.smartlimit = stale.length;
    }
  }

  const sdSnap = await db.ref(SALE_DOWNLOAD_PATH).once('value');
  const sdVal = sdSnap.val() as Record<string, { windowStart?: number }> | null;
  if (sdVal && typeof sdVal === 'object') {
    const stale: string[] = [];
    for (const [key, raw] of Object.entries(sdVal)) {
      const ws = typeof raw?.windowStart === 'number' ? raw.windowStart : null;
      if (ws !== null && now - ws > RATE_LIMIT_DATA_TTL_MS) stale.push(key);
    }
    if (stale.length) {
      await removeKeysInChunks(SALE_DOWNLOAD_PATH, stale);
      out.dlSale = stale.length;
    }
  }

  return out;
}

async function getStats(): Promise<{ visits: number; scans: number }> {
  try {
    const ref = db.ref(STATS_PATH);
    const snap = await ref.once('value');
    const val = snap.val() || {};
    return {
      visits: typeof val.visits === 'number' ? val.visits : 0,
      scans: typeof val.scans === 'number' ? val.scans : 0,
    };
  } catch {
    return { visits: 0, scans: 0 };
  }
}

async function incrementVisits(): Promise<void> {
  const ref = db.ref(`${STATS_PATH}/visits`);
  await ref.transaction((cur) => (typeof cur === 'number' ? cur : 0) + 1);
}

async function incrementScans(count: number): Promise<void> {
  if (count <= 0) return;
  const ref = db.ref(`${STATS_PATH}/scans`);
  await ref.transaction((cur) => (typeof cur === 'number' ? cur : 0) + count);
}

async function recordSuccessfulInstallerStream(): Promise<void> {
  try {
    const ref = db.ref(INTERNAL_INSTALL_STREAM_PATH);
    await ref.transaction((cur) => (typeof cur === 'number' ? cur : 0) + 1);
  } catch (e) {
    console.warn('Internal installer metric:', e);
  }
}

const ScanRequestSchema = z.object({
  url: z.string().url().refine((value) => {
    try {
      const u = new URL(value);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, { message: 'URL must use http or https' }),
  authToken: z.string().optional(),
  advanced: z.boolean().optional(),
  smart: z.boolean().optional(),
  scanType: z.enum(['regular', 'advanced', 'smart']).optional(),
  privateScan: z.boolean().optional(),
  scope: z.enum(['all', 'webmcp', 'mcp', 'ai-seo']).optional(),
  runtime: z.boolean().optional(),
  localOnly: z.boolean().optional(),
});

interface CheckResult {
  id: string;
  name: string;
  description: string;
  status: 'pass' | 'fail' | 'warn';
  score: number;
  details?: string;
  explanation?: string;
  recommendation?: string;
}

interface SiteHealth {
  totalPagesScanned: number;
  totalBrokenLinks: number;
  pagesWithIssues: string[];
}

interface SmartRecommendation {
  checkId: string;
  section: string;
  issue: string;
  suggestedFix: string;
  priority: 'high' | 'medium' | 'low';
}

interface SmartMeta {
  status:
    | 'ok'
    | 'no_api_key'
    | 'no_failing_checks'
    | 'empty_text'
    | 'invalid_json'
    | 'no_valid_items'
    | 'gemini_error'
    | 'timeout';
  detail?: string;
  durationMs?: number;
}

interface ScanResponse {
  url: string;
  totalScore: number;
  checks: CheckResult[];
  summary: string;
  agentView: string;
  tokenEstimate: number;
  siteHealth?: SiteHealth;
  smartRecommendations?: SmartRecommendation[];
  smartMeta?: SmartMeta;
  pillars?: unknown;
  runtime?: unknown;
  safety?: unknown;
  scope?: string;
  privacy?: { localOnly: boolean; aiUsed: boolean; disclosure: string };
}

/** Maximum raw score each check function can return */
const MAX_RAW_SCORE: Record<string, number> = {
  'mcp-manifest': 15,
  'llms-txt': 10,
  'robots': 5,
  'meta-tags': 3,
  'security': 10,
  'semantic-html': 10,
  'structured-data': 10,
  'ai-seo': 4,
  'accessibility': 10,
  'performance': 10,
  'link-health': 10,
  'content-density': 10,
  'readability': 10,
};

/** Standard mode weights (discovery + basic permissions). Total = 100 */
const STANDARD_WEIGHTS: Record<string, number> = {
  'mcp-manifest': 15,
  'llms-txt': 15,
  'robots': 10,
  'meta-tags': 10,
  'security': 10,
  'semantic-html': 10,
  'structured-data': 10,
  'ai-seo': 5,
  'accessibility': 5,
  'performance': 5,
  'link-health': 5,
  'content-density': 0,
  'readability': 0,
};

/** Advanced mode weights (deep quality + structure). Total = 100 */
const ADVANCED_WEIGHTS: Record<string, number> = {
  'accessibility': 15,
  'link-health': 10,
  'semantic-html': 10,
  'structured-data': 10,
  'mcp-manifest': 10,
  'llms-txt': 10,
  'robots': 5,
  'meta-tags': 5,
  'security': 5,
  'ai-seo': 5,
  'content-density': 5,
  'readability': 5,
  'performance': 5,
};

/** SMART mode weights (AI agent consumption focus: structure, density, readability). Total = 100 */
const SMART_WEIGHTS: Record<string, number> = {
  'structured-data': 12,
  'semantic-html': 12,
  'content-density': 10,
  'readability': 10,
  'accessibility': 10,
  'llms-txt': 10,
  'mcp-manifest': 10,
  'ai-seo': 5,
  'link-health': 8,
  'robots': 5,
  'meta-tags': 5,
  'security': 5,
  'performance': 2,
};

function isSafeUrl(inputUrl: string): boolean {
  try {
    const u = new URL(inputUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const hostname = u.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return false;
    if (hostname.includes('internal')) return false;
    return true;
  } catch {
    return false;
  }
}

function isPrivateOrSensitiveIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link local + cloud metadata neighborhood
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking range
  if (a >= 224) return true; // multicast/reserved
  return false;
}

function isPrivateOrSensitiveIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fe80:')) return true; // link-local
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice('::ffff:'.length);
    return net.isIP(v4) === 4 ? isPrivateOrSensitiveIpv4(v4) : true;
  }
  return false;
}

function isPrivateOrSensitiveIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateOrSensitiveIpv4(ip);
  if (family === 6) return isPrivateOrSensitiveIpv6(ip);
  return true;
}

async function assertPublicHttpUrl(inputUrl: string): Promise<void> {
  const u = new URL(inputUrl);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error('Unsupported URL scheme');
  }
  const hostname = u.hostname.toLowerCase();
  if (hostname === 'localhost') throw new Error('Localhost is not allowed');
  const hostIpFamily = net.isIP(hostname);
  if (hostIpFamily) {
    if (isPrivateOrSensitiveIp(hostname)) throw new Error('Private or sensitive IP is not allowed');
    return;
  }
  const records = await dnsLookup(hostname, { all: true, verbatim: true });
  if (!records || records.length === 0) throw new Error('Host cannot be resolved');
  for (const rec of records) {
    if (isPrivateOrSensitiveIp(rec.address)) {
      throw new Error('Resolved to private or sensitive IP');
    }
  }
}

async function fetchWithTimeoutRaw(url: string, options: RequestInit = {}, timeout = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (e) {
    clearTimeout(id);
    throw e;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeout = 8000) {
  let currentUrl = url;
  let currentMethod = options.method ?? 'GET';
  let currentBody = options.body;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHttpUrl(currentUrl);
    const response = await fetchWithTimeoutRaw(
      currentUrl,
      {
        ...options,
        method: currentMethod,
        body: currentBody,
        redirect: 'manual',
      },
      timeout
    );
    const status = response.status;
    const isRedirect = status >= 300 && status < 400;
    if (!isRedirect) return response;

    const location = response.headers.get('location');
    if (!location) return response;
    if (hop === MAX_REDIRECTS) {
      throw new Error('Too many redirects');
    }

    const nextUrl = new URL(location, currentUrl).toString();
    currentUrl = nextUrl;

    // Match common browser behavior on redirect method switching.
    if (status === 303 || ((status === 301 || status === 302) && currentMethod.toUpperCase() === 'POST')) {
      currentMethod = 'GET';
      currentBody = undefined;
    }
  }
  throw new Error('Too many redirects');
}

function extractAgentText(html: string): string {
  const $ = cheerio.load(html);
  $('script, style, noscript, iframe, svg, link, meta').remove();
  return ($('body').text() || '').replace(/\s+/g, ' ').trim();
}

async function checkReadability(text: string): Promise<CheckResult> {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const wordCount = words.length;
  const sentenceCount = sentences.length || 1;
  const avgWordsPerSentence = wordCount / sentenceCount;
  let score = 0;
  let status: 'pass' | 'warn' | 'fail' = 'fail';
  let details = '';
  if (wordCount < 50) {
    status = 'fail';
    details = 'Content too short to analyze.';
  } else if (avgWordsPerSentence >= 10 && avgWordsPerSentence <= 25) {
    score = 10;
    status = 'pass';
    details = `Good readability (${avgWordsPerSentence.toFixed(1)} words/sentence).`;
  } else if (avgWordsPerSentence > 25) {
    score = 5;
    status = 'warn';
    details = `Sentences are long (${avgWordsPerSentence.toFixed(1)} words/sentence).`;
  } else {
    score = 5;
    status = 'warn';
    details = `Sentences are very short (${avgWordsPerSentence.toFixed(1)} words/sentence).`;
  }
  const explanation = 'AI agents parse your page as text. Sentences that are too long or too fragmented reduce context retention and waste tokens. Ideal content has 10–25 words per sentence.';
  const recommendation = status === 'pass'
    ? 'Keep your content concise. Update llms.txt when you add new pages.'
    : status === 'warn'
      ? avgWordsPerSentence > 25
        ? 'Break long sentences into shorter ones. Aim for 10–25 words per sentence.'
        : 'Combine very short sentences where it improves flow. Aim for 10–25 words per sentence.'
      : 'Add more substantial content (at least 50 words). Ensure sentences are clear and well-structured.';
  return { id: 'readability', name: 'AI Readability', description: 'Checks if content is concise.', status, score, details, explanation, recommendation };
}

async function checkRobotsTxt(baseUrl: string, authToken?: string): Promise<CheckResult> {
  const explanation = 'robots.txt tells crawlers which paths they may access. AI crawlers (GPTBot, ClaudeBot, PerplexityBot) read it. Blocking them prevents your content from being used by AI assistants.';
  try {
    const robotsUrl = new URL('/robots.txt', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;
    const response = await fetchWithTimeout(robotsUrl, { headers });
    if (!response.ok) {
      return { id: 'robots', name: 'Robots.txt', description: 'Checks robots.txt.', status: 'warn', score: 2, details: 'robots.txt not found.', explanation, recommendation: 'Create a /robots.txt file. At minimum use: User-agent: * and Allow: /. Avoid Disallow: / unless you have a reason.' };
    }
    return { id: 'robots', name: 'Robots.txt', description: 'Checks robots.txt.', status: 'pass', score: 5, details: 'robots.txt accessible.', explanation, recommendation: 'Review your robots.txt. Ensure you do not Disallow: / for GPTBot, ClaudeBot, or PerplexityBot if you want AI visibility.' };
  } catch {
    return { id: 'robots', name: 'Robots.txt', description: 'Checks robots.txt.', status: 'fail', score: 0, details: 'Failed to fetch robots.txt.', explanation, recommendation: 'Ensure /robots.txt is publicly reachable. Check server config and firewall rules.' };
  }
}

async function checkLlmsTxt(baseUrl: string, authToken?: string): Promise<CheckResult> {
  const explanation = 'llms.txt is a markdown file at /llms.txt that gives AI agents a concise overview of your site. It reduces token waste and helps agents find the right pages.';
  try {
    const llmsUrl = new URL('/llms.txt', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;
    const response = await fetchWithTimeout(llmsUrl, { headers });
    if (response.ok) {
      return { id: 'llms-txt', name: 'llms.txt', description: 'Checks for /llms.txt.', status: 'pass', score: 10, details: 'Found /llms.txt file.', explanation, recommendation: 'Keep llms.txt updated when you add pages or APIs. Include links to key content and any API docs.' };
    }
    return { id: 'llms-txt', name: 'llms.txt', description: 'Checks for /llms.txt.', status: 'fail', score: 0, details: '/llms.txt not found.', explanation, recommendation: 'Create /llms.txt with markdown. Include: site purpose, main pages, API endpoints, and key topics. See llms.txt spec for format.' };
  } catch {
    return { id: 'llms-txt', name: 'llms.txt', description: 'Checks for /llms.txt.', status: 'fail', score: 0, details: 'Error checking /llms.txt.', explanation, recommendation: 'Ensure /llms.txt is publicly reachable. Use plain text or markdown.' };
  }
}

async function checkMcpManifest(baseUrl: string, html: string, authToken?: string): Promise<CheckResult> {
  let found = false;
  const $ = cheerio.load(html);
  if ($('link[rel="mcp"], link[rel="model-context-protocol"]').length > 0) found = true;
  try {
    const wkUrl = new URL('/.well-known/mcp.json', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;
    const response = await fetchWithTimeout(wkUrl, { headers });
    if (response.ok) found = true;
  } catch {}
  const explanation = 'Server-side MCP discovery uses /.well-known/mcp.json or <link rel="mcp">. This is separate from browser WebMCP (document.modelContext) and from AI SEO files such as llms.txt.';
  if (found) {
    return { id: 'mcp-manifest', name: 'Server-side MCP manifest', description: 'Checks for a server-side MCP discovery document.', status: 'pass', score: 15, details: 'Found MCP manifest.', explanation, recommendation: 'Keep the manifest in sync with a live MCP server. A file alone does not make tools callable, and it does not replace browser WebMCP tools.' };
  }
  return { id: 'mcp-manifest', name: 'Server-side MCP manifest', description: 'Checks for a server-side MCP discovery document.', status: 'fail', score: 0, details: 'No MCP manifest found.', explanation, recommendation: 'Publish /.well-known/mcp.json only if an MCP server or agent workflow can answer tool calls. For Chrome page tools, add WebMCP forms or registerTool instead.' };
}

async function checkSemanticHtml(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const mains = $('main').length;
  const navs = $('nav').length;
  const articles = $('article').length;
  const h1s = $('h1').length;
  let score = (mains > 0 ? 3 : 0) + (navs > 0 ? 2 : 0) + (articles > 0 ? 2 : 0) + (h1s === 1 ? 3 : h1s > 1 ? 1 : 0);
  score = Math.min(10, score);
  const explanation = 'Semantic tags (main, nav, article, h1) give structure to your page. AI agents use them to find primary content and skip boilerplate. One h1 per page improves clarity.';
  const recommendation = score >= 7
    ? 'Maintain your structure. Use <main> for primary content and <article> for standalone pieces.'
    : score > 3
      ? 'Add <main> around primary content, <nav> for menus, and ensure exactly one <h1> per page.'
      : 'Wrap primary content in <main>, menus in <nav>, and use a single <h1> for the page title. Avoid multiple h1s.';
  return {
    id: 'semantic-html',
    name: 'Semantic HTML',
    description: 'Checks semantic tags.',
    status: score >= 7 ? 'pass' : score > 3 ? 'warn' : 'fail',
    score,
    details: `main: ${mains}, nav: ${navs}, article: ${articles}, h1: ${h1s}`,
    explanation,
    recommendation,
  };
}

async function checkStructuredData(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const jsonLdScripts = $('script[type="application/ld+json"]');
  const metaOg = $('meta[property^="og:"]').length;
  let score = 0;
  if (jsonLdScripts.length > 0) {
    score += 5;
    let valid = 0;
    jsonLdScripts.each((_, el) => {
      try {
        const json = JSON.parse($(el).html() || '{}');
        if (json['@context'] && json['@type']) valid++;
      } catch {}
    });
    score += valid === jsonLdScripts.length ? 5 : valid > 0 ? 2 : 0;
  } else if (metaOg > 0) score += 5;
  const explanation = 'JSON-LD and Open Graph give agents and search engines a machine-readable view of your content. Schema.org types (Organization, Article, FAQPage) help AI understand your site.';
  const recommendation = score >= 8
    ? 'Keep schemas valid. Add Dataset or APIReference if you expose data or APIs.'
    : score >= 5
      ? 'Add JSON-LD with @context and @type. Prioritize Organization, WebSite, and page-specific types (Article, FAQPage).'
      : 'Add <script type="application/ld+json"> with valid Schema.org markup. Start with Organization and WebSite.';
  return {
    id: 'structured-data',
    name: 'Structured Data',
    description: 'Checks JSON-LD/OpenGraph.',
    status: score >= 8 ? 'pass' : score >= 5 ? 'warn' : 'fail',
    score,
    details: score > 0 ? 'Found structured data.' : 'No structured data found.',
    explanation,
    recommendation,
  };
}

async function checkContentDensity(html: string, text: string): Promise<CheckResult> {
  const ratio = html.length > 0 ? text.length / html.length : 0;
  const pct = (ratio * 100).toFixed(1);
  const status: 'pass' | 'warn' | 'fail' = ratio >= 0.15 ? 'pass' : ratio >= 0.1 ? 'warn' : 'fail';
  const score = ratio >= 0.15 ? 10 : ratio >= 0.1 ? 5 : 0;
  const explanation = 'Content density is the ratio of visible text to total HTML. Low density often means heavy JS, ads, or markup. AI agents waste tokens on HTML bloat.';
  const recommendation = ratio >= 0.15 ? 'Keep content dense. Avoid unnecessary scripts and markup.' : ratio >= 0.1 ? 'Reduce HTML bloat. Use SSR or prerendering so agents see content without executing JS.' : 'Consider SSR or prerendering. Many agents cannot run JS and may see an empty page.';
  return { id: 'content-density', name: 'Content Density', description: 'Text to code ratio.', status, score, details: `Ratio: ${pct}%.`, explanation, recommendation };
}

async function checkLinkHealth(baseUrl: string, html: string, authToken?: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const links: string[] = [];
  const baseHost = new URL(baseUrl).hostname;
  $('a[href]').each((_, el) => {
    if (links.length >= 5) return false;
    const href = $(el).attr('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return true;
    try {
      const absolute = new URL(href, baseUrl);
      if (absolute.hostname === baseHost) links.push(absolute.toString());
    } catch {}
    return true;
  });
  const explanation = 'Broken internal links trap AI crawlers and waste their budget. Agents follow links to discover content; 404s and timeouts reduce your effective visibility.';
  if (links.length === 0) return { id: 'link-health', name: 'Link Health', description: 'Internal links.', status: 'pass', score: 10, details: 'No internal links.', explanation, recommendation: 'When you add internal links, ensure they return 200. Use redirects sparingly.' };
  let broken = 0;
  const headers: Record<string, string> = {};
  if (authToken) headers['Authorization'] = authToken;
  for (const link of links) {
    try {
      const res = await fetchWithTimeout(link, { method: 'HEAD', headers }, 3000);
      if (!res.ok) broken++;
    } catch {
      broken++;
    }
  }
  const score = Math.max(0, 10 - broken * 2);
  const recommendation = broken === 0 ? 'Keep links valid. Run periodic checks.' : 'Fix or remove broken links. Update hrefs, add redirects, or return 410 for removed pages.';
  return { id: 'link-health', name: 'Link Health', description: 'Internal links.', status: broken === 0 ? 'pass' : broken < 3 ? 'warn' : 'fail', score, details: `${broken}/${links.length} broken.`, explanation, recommendation };
}

async function checkPerformance(duration: number): Promise<CheckResult> {
  const score = duration < 500 ? 10 : duration < 1500 ? 5 : 0;
  const status: 'pass' | 'warn' | 'fail' = score === 10 ? 'pass' : score === 5 ? 'warn' : 'fail';
  const explanation = 'AI agents have strict timeouts. Slow responses cause failed fetches and reduce how much of your site they can crawl.';
  const recommendation = score === 10 ? 'Monitor response times. Use caching and CDNs to stay fast.' : score === 5 ? 'Optimize server response. Add caching, reduce DB queries, or use a CDN.' : 'Improve TTFB. Check server load, database queries, and consider a CDN or edge caching.';
  return { id: 'performance', name: 'Performance', description: 'Response time.', status, score, details: `${duration.toFixed(0)}ms`, explanation, recommendation };
}

async function checkAccessibility(html: string, authToken?: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const viewport = $('meta[name="viewport"]').length > 0;
  const images = $('img');
  const imagesWithAlt = $('img[alt]').length;
  const hasGoodAltCoverage = images.length === 0 || imagesWithAlt / images.length >= 0.8;
  let score = (viewport ? 5 : 0) + (hasGoodAltCoverage ? 5 : 0);
  const explanation = 'AI agents use the accessibility tree. Viewport and alt text help them understand layout and images. Missing alt text hides image context from agents.';
  let recommendation = '';
  if (score >= 8) {
    recommendation = 'Keep images accessible. Add alt text to any new images.';
  } else if (score >= 5) {
    if (!viewport && !hasGoodAltCoverage) {
      recommendation = 'Add <meta name="viewport" content="width=device-width"> and ensure 80%+ of images have descriptive alt text.';
    } else if (!viewport) {
      recommendation = 'Add <meta name="viewport" content="width=device-width">.';
    } else {
      recommendation = 'Ensure 80%+ of images have descriptive alt text.';
    }
  } else {
    recommendation = 'Add <meta name="viewport" content="width=device-width">. Add alt text to all meaningful images.';
  }
  const details = `${viewport ? 'Viewport found.' : 'Missing viewport.'} Images with alt: ${imagesWithAlt}/${images.length || 0}.`;
  return { id: 'accessibility', name: 'Accessibility', description: 'Viewport, alt text.', status: score >= 8 ? 'pass' : score >= 5 ? 'warn' : 'fail', score: Math.min(10, score), details, explanation, recommendation };
}

async function checkMetaTags(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const robots = ($('meta[name="robots"]').attr('content') || '').toLowerCase();
  let score = 0;
  let status: 'pass' | 'warn' | 'fail' = 'fail';
  let details = '';
  const explanation = 'The robots meta tag controls indexing and AI access. noai and noimageai block AI crawlers. index, follow allows both search and AI.';
  let recommendation = '';
  if (robots.includes('noai') || robots.includes('noimageai') || robots.includes('noindex')) {
    score = 0;
    status = 'fail';
    details = robots ? `Blocks AI: ${robots}` : 'Blocks indexing or AI.';
    recommendation = 'Remove noai, noimageai, and noindex if you want AI visibility. Use <meta name="robots" content="index, follow"> to allow crawlers.';
  } else if (!robots || robots.trim() === '') {
    score = 2;
    status = 'warn';
    details = 'No robots meta. Add <meta name="robots" content="index, follow"> for explicit AI permission.';
    recommendation = 'Add <meta name="robots" content="index, follow"> in <head> to explicitly allow AI crawlers.';
  } else {
    score = 3;
    status = 'pass';
    details = `Robots meta: ${robots}`;
    recommendation = 'Your meta allows AI. Avoid adding noai or noimageai unless you have a specific reason.';
  }
  return { id: 'meta-tags', name: 'Meta Tag Permissions', description: 'Robots meta.', status, score, details, explanation, recommendation };
}

async function checkAiSeo(baseUrl: string, html: string, authToken?: string): Promise<CheckResult> {
  let score = 0;
  const headers: Record<string, string> = {};
  if (authToken) headers['Authorization'] = authToken;
  try {
    const s = await fetchWithTimeout(new URL('/sitemap.xml', baseUrl).toString(), { method: 'HEAD', headers });
    if (s.ok) score += 2;
  } catch {}
  const $ = cheerio.load(html);
  if ($('meta[name="description"]').attr('content') && ($('meta[name="description"]').attr('content') || '').length > 10) score += 2;
  const explanation = 'Sitemap.xml helps crawlers discover pages. Meta description gives agents a concise summary. Both reduce wasted crawls and improve context.';
  const recommendation = score >= 4 ? 'Keep sitemap and meta description updated when you add or change pages.' : score >= 2 ? 'Add sitemap.xml and meta description. Ensure sitemap lists all important URLs.' : 'Create /sitemap.xml and add <meta name="description" content="..."> with 50+ characters per page.';
  return { id: 'ai-seo', name: 'AI SEO', description: 'Sitemap, meta.', status: score >= 4 ? 'pass' : score >= 2 ? 'warn' : 'fail', score, details: `Score: ${score}`, explanation, recommendation };
}

const GEMINI_TIMEOUT_MS = 45_000;
const GEMINI_ATTEMPT_TIMEOUT_MS = 25_000;
const HIKAYAT_GEMINI_TIMEOUT_MS = 90_000;
const HIKAYAT_RATE_LIMIT_PATH = 'hikayat/ratelimit';
const HIKAYAT_RATE_LIMIT_MAX = 10;
const HIKAYAT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const HIKAYAT_DAILY_MAX = 25;
const HIKAYAT_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const HIKAYAT_CHALLENGE_MIN_MS = 3000;
const HIKAYAT_CHALLENGE_MAX_MS = 5 * 60 * 1000;
const HIKAYAT_TOPIC_MIN_LEN = 12;
const HIKAYAT_TOPIC_MAX_LEN = 800;

/** Shorter targets for live AI generation (faster, fits function timeout). */
const HIKAYAT_CUSTOM_GRADE_RULES: Record<
  number,
  { paragraphs: string; sentencesPerPara: string; maxWords: number; grammar: string }
> = {
  1: { paragraphs: '4', sentencesPerPara: '2-3', maxWords: 4, grammar: 'Present tense only, very simple vocabulary' },
  2: { paragraphs: '4', sentencesPerPara: '2-3', maxWords: 6, grammar: 'Present tense and simple past' },
  3: { paragraphs: '5', sentencesPerPara: '2-3', maxWords: 8, grammar: 'Varied tenses, richer vocabulary' },
  4: { paragraphs: '5', sentencesPerPara: '3-4', maxWords: 10, grammar: 'Subordinate clauses, more complex sentences' },
  5: { paragraphs: '6', sentencesPerPara: '3-4', maxWords: 14, grammar: 'Figurative language and literary expressions' },
  6: { paragraphs: '6', sentencesPerPara: '3-4', maxWords: 15, grammar: 'Advanced MSA with literary tone' },
  7: { paragraphs: '6', sentencesPerPara: '4-5', maxWords: 17, grammar: 'UAE MoE Grade 7: narrative and informational text types' },
  8: { paragraphs: '6', sentencesPerPara: '4-5', maxWords: 20, grammar: 'UAE MoE Grade 8: expository and persuasive style' },
};

const HikayatGenerateSchema = z.object({
  grade: z.number().int().min(1).max(8),
  topic: z.string().min(HIKAYAT_TOPIC_MIN_LEN).max(HIKAYAT_TOPIC_MAX_LEN),
  theme: z.string().max(200).optional(),
  focusWords: z.array(z.string().max(80)).max(8).optional(),
  challengeToken: z.string().min(8).max(512),
  honeypot: z.string().optional(),
  clientTs: z.number().int().positive(),
});

type HikayatStory = {
  title: string;
  attribution: string;
  keyWords: { arabic: string; roman: string; english: string }[];
  paragraphs: {
    sentences: { words: { arabic: string; roman: string; english: string }[] }[];
  }[];
};

function parseHikayatJson(raw: string): HikayatStory | null {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  try {
    return JSON.parse(text) as HikayatStory;
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as HikayatStory;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function validateHikayatStory(data: HikayatStory | null): data is HikayatStory {
  if (!data || typeof data.title !== 'string') return false;
  if (!Array.isArray(data.paragraphs) || data.paragraphs.length < 4) return false;
  if (!Array.isArray(data.keyWords) || data.keyWords.length < 4) return false;
  const AR = /[\u0600-\u06FF]/;
  const LAT = /[A-Za-z]/;
  let badWords = 0;
  let totalWords = 0;
  for (const p of data.paragraphs) {
    if (!Array.isArray(p.sentences) || p.sentences.length < 1) return false;
    for (const s of p.sentences) {
      if (!Array.isArray(s.words) || s.words.length < 1) return false;
      for (const word of s.words) {
        if (word.arabic === '.' || word.arabic === '،') continue;
        totalWords++;
        const arOk = AR.test(word.arabic);
        const roOk = !word.roman || LAT.test(word.roman);
        const enOk = !word.english || LAT.test(word.english);
        if (!arOk || !roOk || !enOk) badWords++;
      }
    }
  }
  if (totalWords > 0 && badWords / totalWords > 0.08) return false;
  return true;
}

function hikayatChallengeSecret(): string {
  return process.env.HIKAYAT_CHALLENGE_SECRET || process.env.GEMINI_API_KEY || 'hikayat-challenge-fallback';
}

function createHikayatChallenge(ip: string): { token: string; issuedAt: number } {
  const issuedAt = Date.now();
  const payload = `${hashIp(ip)}:${issuedAt}`;
  const sig = crypto.createHmac('sha256', hikayatChallengeSecret()).update(payload).digest('hex').slice(0, 32);
  const token = Buffer.from(`${issuedAt}:${sig}`).toString('base64url');
  return { token, issuedAt };
}

function verifyHikayatChallenge(ip: string, token: string, clientTs: number): boolean {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8');
    const colon = raw.indexOf(':');
    if (colon < 0) return false;
    const issuedAt = parseInt(raw.slice(0, colon), 10);
    const sig = raw.slice(colon + 1);
    if (!Number.isFinite(issuedAt) || !sig) return false;
    const now = Date.now();
    if (now - issuedAt > HIKAYAT_CHALLENGE_MAX_MS) return false;
    if (clientTs - issuedAt < HIKAYAT_CHALLENGE_MIN_MS) return false;
    if (clientTs > now + 60_000) return false;
    const payload = `${hashIp(ip)}:${issuedAt}`;
    const expected = crypto.createHmac('sha256', hikayatChallengeSecret()).update(payload).digest('hex').slice(0, 32);
    if (sig.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

function isSuspiciousHikayatTopic(topic: string): boolean {
  const t = topic.trim().toLowerCase();
  if (/https?:\/\//.test(t)) return true;
  if (/(script|javascript|<\/?|select\s|drop\s|union\s)/i.test(t)) return true;
  if (/(.)\1{8,}/.test(t)) return true;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length >= 4 && new Set(words).size === 1) return true;
  return false;
}

async function checkHikayatRateLimit(ip: string, suffix: string, max: number, windowMs: number): Promise<boolean> {
  const ref = db.ref(`${HIKAYAT_RATE_LIMIT_PATH}/${hashIp(ip + suffix)}`);
  const result = await ref.transaction((cur) => {
    const now = Date.now();
    const data = cur ?? { count: 0, windowStart: now };
    const windowStart = typeof data.windowStart === 'number' ? data.windowStart : now;
    const count = typeof data.count === 'number' ? data.count : 0;
    if (now - windowStart >= windowMs) {
      return { count: 1, windowStart: now };
    }
    if (count >= max) {
      return undefined;
    }
    return { count: count + 1, windowStart };
  });
  return result.committed;
}

async function checkHikayatRateLimits(ip: string): Promise<{ ok: true } | { ok: false; reason: 'hour' | 'day' }> {
  const hourly = await checkHikayatRateLimit(ip, ':hour', HIKAYAT_RATE_LIMIT_MAX, HIKAYAT_RATE_LIMIT_WINDOW_MS);
  if (!hourly) return { ok: false, reason: 'hour' };
  const daily = await checkHikayatRateLimit(ip, ':day', HIKAYAT_DAILY_MAX, HIKAYAT_DAILY_WINDOW_MS);
  if (!daily) return { ok: false, reason: 'day' };
  return { ok: true };
}

function formatHikayatGeminiError(e: unknown): { error: string; status: number } {
  const msg = e instanceof Error ? e.message : String(e);
  if (/429|RESOURCE_EXHAUSTED|credits are depleted|quota|rate.?limit/i.test(msg)) {
    return {
      error:
        'Story generation is temporarily unavailable (AI quota). Please pick a ready-made story from the catalog, or try again later.',
      status: 503,
    };
  }
  if (/401|403|API key|PERMISSION_DENIED/i.test(msg)) {
    return {
      error: 'Story service is not configured correctly. Please use a catalog story for now.',
      status: 503,
    };
  }
  if (/timeout|DEADLINE|timed out/i.test(msg)) {
    return {
      error: 'Story generation timed out. Try a simpler topic or a lower grade.',
      status: 504,
    };
  }
  return {
    error: 'Story generation failed. Please try again or pick a catalog story.',
    status: 502,
  };
}

function hikayatAiBackends(): { label: string; ai: GoogleGenAI; model: string }[] {
  const apiKey = process.env.GEMINI_API_KEY;
  const projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || 'andventure-map';
  const useVertex =
    process.env.USE_VERTEX_AI === 'true' || (!!process.env.GCLOUD_PROJECT && process.env.HIKAYAT_USE_VERTEX !== 'false');
  const backends: { label: string; ai: GoogleGenAI; model: string }[] = [];
  const httpOptions = { timeout: HIKAYAT_GEMINI_TIMEOUT_MS };
  if (useVertex) {
    backends.push({
      label: 'vertex',
      ai: new GoogleGenAI({ vertexai: true, project: projectId, location: 'us-central1', httpOptions }),
      model: 'gemini-2.5-flash',
    });
  }
  if (apiKey) {
    backends.push({
      label: 'gemini-api',
      ai: new GoogleGenAI({ apiKey, httpOptions }),
      model: 'gemini-2.5-flash',
    });
  }
  return backends;
}

async function generateHikayatStory(
  grade: number,
  topic: string,
  theme?: string,
  focusWords?: string[]
): Promise<{ story?: HikayatStory; error?: string; status: number }> {
  const backends = hikayatAiBackends();
  if (backends.length === 0) {
    return { error: 'Story service unavailable', status: 503 };
  }
  const rules = HIKAYAT_CUSTOM_GRADE_RULES[grade] || HIKAYAT_CUSTOM_GRADE_RULES[3];
  const focusLine =
    focusWords && focusWords.length > 0
      ? `Include these as 6-8 key vocabulary words repeated naturally in every paragraph: ${focusWords.join(', ')}.`
      : 'Choose 6-8 key vocabulary words appropriate for the topic and repeat them naturally in every paragraph.';

  const systemPrompt = `You are a master Arabic language educator creating Modern Standard Arabic (MSA) graded reader stories for emerging learners.

RULES:
- Output ONLY valid JSON. No markdown, no backticks, no text before or after.
- Every Arabic word MUST include full harakat (tashkeel/diacritics).
- Cultural settings: Nile, desert, old medinas, date palms, traditional crafts, Baghdad, Cairo, Marrakech, Muscat.
- ${rules.grammar}
- Maximum ${rules.maxWords} words per sentence.
- ${rules.paragraphs} paragraphs, each with ${rules.sentencesPerPara} sentences.
- ${focusLine}

JSON schema (exact shape):
{
  "title": "Arabic title with full diacritics",
  "attribution": "Original story for educational use — حِكَايَة تَعلِيمِيَّة أَصِيلَة",
  "keyWords": [{ "arabic": "...", "roman": "...", "english": "..." }],
  "paragraphs": [{
    "sentences": [{
      "words": [{ "arabic": "...", "roman": "...", "english": "..." }]
    }]
  }]
}`;

  const userPrompt = `Write a graded reader story for Grade ${grade}.

Topic: ${topic}
${theme ? `Theme: ${theme}` : ''}

Targets: ${rules.paragraphs} paragraphs, ${rules.sentencesPerPara} sentences each, max ${rules.maxWords} words per sentence.

Return ONLY the JSON object.`;

  let lastError: unknown = new Error('Story generation failed');
  for (const backend of backends) {
    try {
      const response = await backend.ai.models.generateContent({
        model: backend.model,
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          maxOutputTokens: 8192,
        },
      });
      const text = (response as { text?: string }).text;
      if (!text || typeof text !== 'string') {
        lastError = new Error('Empty response from story generator');
        continue;
      }
      const parsed = parseHikayatJson(text);
      if (!validateHikayatStory(parsed)) {
        lastError = new Error('Invalid story format from generator');
        continue;
      }
      if (!parsed.attribution) {
        parsed.attribution = 'Original story for educational use — حِكَايَة تَعلِيمِيَّة أَصِيلَة';
      }
      return { story: parsed, status: 200 };
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      console.error(`Hikayat generate error (${backend.label}):`, detail);
      lastError = e;
    }
  }
  return formatHikayatGeminiError(lastError);
}

async function generateSmartRecommendations(
  html: string,
  checks: CheckResult[],
  url: string,
  debug?: { rawText?: string; model?: string }
): Promise<{ recommendations: SmartRecommendation[]; meta: SmartMeta }> {
  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY;
  // AI Studio prepaid keys burn out; SMART prefers Vertex (GCP billing) Flash-Lite.
  const allowGeminiApi = process.env.SMART_USE_GEMINI_API === 'true';

  const failingChecks = checks.filter((c) => c.status === 'fail' || c.status === 'warn');
  if (failingChecks.length === 0) {
    return { recommendations: [], meta: { status: 'no_failing_checks', durationMs: Date.now() - startedAt } };
  }

  const htmlSnippet = html.slice(0, 6000);
  const checksSummary = failingChecks.map((c) => `- ${c.id}: ${c.status} - ${c.details || ''} - ${c.recommendation || ''}`).join('\n');

  const prompt = `You are a web quality analyst. Given this HTML snippet (truncated), check results, and URL, produce a JSON array of personalized improvement suggestions.

URL: ${url}

Failing/warning checks:
${checksSummary}

HTML snippet (first ~6k chars):
${htmlSnippet}

${smartPromptGuardrails()}

Return ONLY a valid JSON array. Each object must have: checkId (string), section (string, e.g. "head", "body"), issue (string), suggestedFix (string, concrete code or steps), priority ("high"|"medium"|"low").
Focus on concrete code-level fixes. Limit to 5 items. Example:
[{"checkId":"semantic-html","section":"body","issue":"Missing main element","suggestedFix":"<main>\\n  <!-- your primary content -->\\n</main>","priority":"high"}]`;

  const useVertex = process.env.USE_VERTEX_AI !== 'false';
  // New Firebase projects often can't access Vertex publisher models yet; allow override.
  const projectId =
    process.env.VERTEX_AI_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    process.env.GCP_PROJECT ||
    'webmcpscan';
  const attemptHttpOptions = { timeout: GEMINI_ATTEMPT_TIMEOUT_MS };

  const backends: { label: string; ai: GoogleGenAI; model: string }[] = [];
  if (useVertex) {
    // Cheapest first on Vertex (GCP billing). Prefer current Flash-Lite IDs —
    // older 2.x lite often 404s on projects without prior usage of those models.
    const vertexModels: { location: string; model: string }[] = [
      { location: 'global', model: 'gemini-3.1-flash-lite' },
      { location: 'global', model: 'gemini-3.5-flash-lite' },
      { location: 'global', model: 'gemini-2.5-flash' },
    ];
    for (const m of vertexModels) {
      backends.push({
        label: `vertex:${projectId}:${m.location}:${m.model}`,
        ai: new GoogleGenAI({
          vertexai: true,
          project: projectId,
          location: m.location,
          httpOptions: attemptHttpOptions,
        }),
        model: m.model,
      });
    }
  }
  // Opt-in only: Gemini Developer API uses AI Studio prepaid credits and often 402s.
  if (allowGeminiApi && apiKey) {
    backends.push({
      label: 'gemini-api:gemini-3.1-flash-lite',
      ai: new GoogleGenAI({ apiKey, httpOptions: attemptHttpOptions }),
      model: 'gemini-3.1-flash-lite',
    });
  }

  if (backends.length === 0) {
    return {
      recommendations: [],
      meta: {
        status: 'gemini_error',
        detail: 'No AI backend configured (enable Vertex AI, or set SMART_USE_GEMINI_API=true with GEMINI_API_KEY).',
        durationMs: Date.now() - startedAt,
      },
    };
  }

  const parseRecommendations = (text: string): SmartRecommendation[] | null => {
    let raw = String(text).trim();
    const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) raw = jsonMatch[1].trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      const start = raw.indexOf('[');
      const end = raw.lastIndexOf(']');
      if (start >= 0 && end > start) {
        try {
          parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
        } catch {
          parsed = null;
        }
      } else {
        parsed = null;
      }
    }
    if (!Array.isArray(parsed)) return null;
    const out: SmartRecommendation[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as SmartRecommendation).checkId === 'string' &&
        typeof (item as SmartRecommendation).section === 'string' &&
        typeof (item as SmartRecommendation).issue === 'string' &&
        typeof (item as SmartRecommendation).suggestedFix === 'string' &&
        ['high', 'medium', 'low'].includes((item as SmartRecommendation).priority)
      ) {
        out.push(item as SmartRecommendation);
      }
    }
    return out.length > 0 ? out : null;
  };

  const errors: string[] = [];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (const backend of backends) {
    let lastDetail = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await backend.ai.models.generateContent({
          model: backend.model,
          contents: prompt,
        });
        const text = (response as { text?: string }).text;
        if (!text || typeof text !== 'string') {
          lastDetail = 'empty_text';
          break;
        }
        if (debug) {
          debug.rawText = text;
          debug.model = backend.label;
        }
        const out = parseRecommendations(text);
        if (!out) {
          lastDetail = 'invalid_json';
          break;
        }
        return {
          recommendations: out,
          meta: {
            status: 'ok',
            detail: backend.label,
            durationMs: Date.now() - startedAt,
          },
        };
      } catch (e) {
        lastDetail = e instanceof Error ? e.message : String(e);
        const retryable = /RESOURCE_EXHAUSTED|429|DEADLINE_EXCEEDED|504|UNAVAILABLE|503/i.test(lastDetail);
        if (retryable && attempt === 0) {
          await sleep(1200);
          continue;
        }
        break;
      }
    }
    if (lastDetail) errors.push(`${backend.label}: ${lastDetail.slice(0, 240)}`);
  }

  return {
    recommendations: [],
    meta: {
      status: 'gemini_error',
      detail: errors.join(' | ').slice(0, 900) || 'all backends failed',
      durationMs: Date.now() - startedAt,
    },
  };
}

function adminKeyOk(header: string | string[] | undefined): boolean {
  const expected = process.env.ADMIN_PANEL_KEY || '';
  const given = Array.isArray(header) ? header[0] : header;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function runScoredScan(url: string): Promise<{ html: string; checks: CheckResult[]; totalScore: number; summary: string }> {
  if (!isSafeUrl(url)) throw new Error('Invalid URL. Private or internal IPs are not allowed.');
  try {
    await assertPublicHttpUrl(url);
  } catch {
    throw new Error('Invalid URL. Private or internal IPs are not allowed.');
  }
  const startTime = Date.now();
  let html = '';
  try {
    const response = await fetchWithTimeout(url, { headers: { 'User-Agent': 'WebMCP-Scanner/1.0 (AI-Compatibility-Check)' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    html = await response.text();
  } catch (e: unknown) {
    const msg = e instanceof Error && e.name === 'AbortError' ? 'Connection timed out' : 'Could not fetch URL';
    throw new Error(`${msg}. Ensure it is public and accessible.`);
  }
  const duration = Date.now() - startTime;
  const agentText = extractAgentText(html);
  const [robots, llms, manifest, semantic, structured, perf, a11y, aiSeo, metaTags, contentDensity, linkHealth, readability] = await Promise.all([
    checkRobotsTxt(url),
    checkLlmsTxt(url),
    checkMcpManifest(url, html),
    checkSemanticHtml(html),
    checkStructuredData(html),
    checkPerformance(duration),
    checkAccessibility(html),
    checkAiSeo(url, html),
    checkMetaTags(html),
    checkContentDensity(html, agentText),
    checkLinkHealth(url, html),
    checkReadability(agentText),
  ]);
  const checks: CheckResult[] = [manifest, llms, aiSeo, metaTags, structured, semantic, contentDensity, readability, linkHealth, robots, perf, a11y];
  const isHttps = url.startsWith('https');
  checks.push({
    id: 'security',
    name: 'Transport Security',
    description: 'Checks for HTTPS.',
    status: isHttps ? 'pass' : 'fail',
    score: isHttps ? 10 : 0,
    details: isHttps ? 'Uses HTTPS.' : 'Uses HTTP (Insecure).',
    explanation: 'HTTPS encrypts traffic.',
    recommendation: isHttps ? 'Keep using HTTPS.' : 'Enable HTTPS and redirect HTTP to HTTPS.',
  });
  let totalScore = 0;
  for (const check of checks) {
    const maxRaw = MAX_RAW_SCORE[check.id] ?? 10;
    const weight = SMART_WEIGHTS[check.id] ?? 0;
    const weightedScore = maxRaw > 0 ? (check.score / maxRaw) * weight : 0;
    check.score = Math.round(weightedScore * 10) / 10;
    totalScore += check.score;
  }
  totalScore = Math.round(totalScore * 10) / 10;
  let summary = 'Poor (Opaque).';
  if (totalScore >= 90) summary = 'Excellent (AI Native).';
  else if (totalScore >= 75) summary = 'Good (AI Ready).';
  else if (totalScore >= 60) summary = 'Fair (Human Focused).';
  return { html, checks, totalScore, summary };
}

async function attachExtendedScan(
  url: string,
  html: string,
  checks: CheckResult[],
  options: { authToken?: string; scope?: 'all' | 'webmcp' | 'mcp' | 'ai-seo'; runtime?: boolean; localOnly?: boolean },
): Promise<{
  checks: CheckResult[];
  pillars: unknown;
  runtime: unknown;
  safety: unknown;
  discovered: { mcpServerHint: boolean; webmcpTools: unknown[] };
}> {
  const extra = await analyzeExtensions({
    url,
    html,
    scope: options.scope,
    runtime: Boolean(options.runtime),
    localOnly: options.localOnly,
    authToken: options.authToken,
  });
  const merged = mergePillarsWithLegacy(checks, extra);
  return {
    checks: merged.checks,
    pillars: merged.pillars,
    runtime: merged.runtime,
    safety: merged.safety,
    discovered: extra.discovered,
  };
}

export const api = functions
  .runWith({ timeoutSeconds: 120, memory: '512MB' })
  .https.onRequest(async (req, res) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.set('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, X-Firebase-AppCheck, X-Admin-Key');
      res.status(204).send('');
      return;
    }

    const path = (req.path || req.url || '').split('?')[0];

    // GET /api/leaderboard - return top N highest scores globally (path may be /api/leaderboard or /leaderboard after rewrite)
    if ((path.includes('leaderboard') || path.endsWith('/leaderboard')) && req.method === 'GET') {
      if (!isAllowedWebRequest(req)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      try {
        let limit = 20;
        const q = (req as { query?: Record<string, string> }).query;
        const rawUrl = req.url || (req as { originalUrl?: string }).originalUrl || '';
        const limitStr = q?.limit ?? (rawUrl.includes('?') ? new URLSearchParams(rawUrl.split('?')[1]).get('limit') : null);
        if (limitStr) {
          const limitParam = parseInt(limitStr, 10);
          limit = isNaN(limitParam) || limitParam < 1 ? 20 : Math.min(limitParam, 100);
        }
        const typeRaw = q?.type ?? (rawUrl.includes('?') ? new URLSearchParams(rawUrl.split('?')[1]).get('type') : null);
        const scanType: ScanType = typeRaw === 'smart' || typeRaw === 'advanced' || typeRaw === 'regular' ? typeRaw : 'regular';
        const top = await getTopScores(scanType, limit);
        res.set('Cache-Control', 'no-store, max-age=0');
        res.json(top);
      } catch (e) {
        console.error('Leaderboard GET error:', e);
        res.status(500).json([]);
      }
      return;
    }

    // DELETE /api/leaderboard?secret=XXX - wipe leaderboard (requires LEADERBOARD_WIPE_SECRET env). Add &legacy=1 to also wipe old v2.
    if ((path.includes('leaderboard') || path.endsWith('/leaderboard')) && req.method === 'DELETE') {
      const rawUrl = req.url || (req as { originalUrl?: string }).originalUrl || '';
      const params = rawUrl.includes('?') ? new URLSearchParams(rawUrl.split('?')[1]) : new URLSearchParams();
      const secret = params.get('secret');
      const wipeLegacy = params.get('legacy') === '1';
      const expected = process.env.LEADERBOARD_WIPE_SECRET;
      if (!expected || secret !== expected) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      try {
        await db.ref(LEADERBOARD_PATH).remove();
        if (wipeLegacy) await db.ref('webmcp/leaderboard_v2').remove();
        res.json({ ok: true, message: wipeLegacy ? 'Leaderboard v2 and v3 wiped' : 'Leaderboard wiped' });
      } catch (e) {
        console.error('Leaderboard wipe error:', e);
        res.status(500).json({ error: 'Failed to wipe leaderboard' });
      }
      return;
    }

    // GET /api/stats - return visits and scans (do not match /api/survey/stats)
    if (
      req.method === 'GET' &&
      (path === '/api/stats' || path === '/stats') &&
      !path.includes('/survey/')
    ) {
      try {
        const stats = await getStats();
        res.json(stats);
      } catch (e) {
        console.error('Stats GET error:', e);
        res.status(500).json({ visits: 0, scans: 0 });
      }
      return;
    }

    // POST /api/stats/visit - increment visits
    if (path.endsWith('/stats/visit') && req.method === 'POST') {
      try {
        await incrementVisits();
        const stats = await getStats();
        res.json(stats);
      } catch (e) {
        console.error('Stats visit error:', e);
        res.status(500).json({ error: 'Failed to record visit' });
      }
      return;
    }

    // GET /api/sponsor-clicks - debug: return current counts
    if (path.includes('sponsor-clicks') && req.method === 'GET') {
      try {
        const snap = await db.ref('webmcp/sponsorClicks').once('value');
        res.json(snap.val() || {});
      } catch (e) {
        console.error('Sponsor clicks GET error:', e);
        res.status(500).json({});
      }
      return;
    }

    // POST /api/sponsor-click - record sponsor link click (body: { sponsorId: string })
    const VALID_SPONSOR_IDS = new Set(['veox', 'revmatics', 'bzb-digital', 'its-governance', 'shademont', 'ostrich-ai']);
    if ((path.endsWith('/sponsor-click') || path === '/sponsor-click') && req.method === 'POST') {
      try {
        const sponsorId = typeof req.body?.sponsorId === 'string' ? req.body.sponsorId.replace(/[^a-z0-9-]/gi, '-').toLowerCase() : '';
        if (!sponsorId || !VALID_SPONSOR_IDS.has(sponsorId)) {
          res.status(400).json({ error: 'Invalid sponsorId', received: req.body });
          return;
        }
        const clickRef = db.ref(`webmcp/sponsorClicks/${sponsorId}`);
        await clickRef.transaction((cur) => (typeof cur === 'number' ? cur : 0) + 1);
        console.log('Sponsor click recorded:', sponsorId);
        res.status(204).send('');
      } catch (e) {
        console.error('Sponsor click error:', e);
        res.status(500).json({ error: 'Failed to record click' });
      }
      return;
    }

    // POST /api/stats/scan - increment scans (body: { count: number })
    if (path.endsWith('/stats/scan') && req.method === 'POST') {
      try {
        const count = typeof req.body?.count === 'number' ? req.body.count : 1;
        await incrementScans(count);
        const stats = await getStats();
        res.json(stats);
      } catch (e) {
        console.error('Stats scan error:', e);
        res.status(500).json({ error: 'Failed to record scan' });
      }
      return;
    }

    // POST /api/license/validate - validate Pro passkey (one-time use, Gumroad license)
    if ((path.endsWith('/license/validate') || path === '/license/validate') && req.method === 'POST') {
      const clientIp = getClientIp(req);
      const limitKey = hashIp(clientIp + ':license');
      const limitRef = db.ref(`${RATE_LIMIT_PATH}/${limitKey}`);
      const limitSnap = await limitRef.once('value');
      const limitData = limitSnap.val();
      const now = Date.now();
      const windowStart = typeof limitData?.windowStart === 'number' ? limitData.windowStart : now;
      const limitCount = typeof limitData?.count === 'number' ? limitData.count : 0;
      if (now - windowStart < RATE_LIMIT_WINDOW_MS && limitCount >= 5) {
        res.status(429).json({ valid: false, error: 'Too many attempts. Try again later.' });
        return;
      }

      // Count every attempt toward the per-IP limit (including invalid/rejected) so brute-force
      // attempts against unknown keys are actually throttled. Without this, the early-return
      // failure paths below would never increment the counter.
      await limitRef.transaction((cur) => {
        const data = cur ?? { count: 0, windowStart: now };
        const ws = typeof data.windowStart === 'number' ? data.windowStart : now;
        const c = typeof data.count === 'number' ? data.count : 0;
        if (now - ws >= RATE_LIMIT_WINDOW_MS) return { count: 1, windowStart: now };
        return { count: c + 1, windowStart: ws };
      });

      const licenseKey = typeof req.body?.license_key === 'string' ? req.body.license_key.trim() : '';
      const productId = process.env.GUMROAD_PRO_PRODUCT_ID;
      const productPermalink = process.env.GUMROAD_PRO_PRODUCT_PERMALINK;
      const gumroadToken = process.env.GUMROAD_ACCESS_TOKEN;

      if (!licenseKey || licenseKey.length < 8) {
        res.status(400).json({ valid: false, error: 'Invalid license key format.' });
        return;
      }
      if ((!productId && !productPermalink) || !gumroadToken) {
        console.error('GUMROAD_PRO_PRODUCT_ID or GUMROAD_PRO_PRODUCT_PERMALINK and GUMROAD_ACCESS_TOKEN required');
        res.status(503).json({ valid: false, error: 'License validation not configured.' });
        return;
      }

      const keyHash = crypto.createHash('sha256').update(licenseKey.toLowerCase()).digest('hex').slice(0, 32);
      const usedRef = db.ref(`${LICENSES_USED_PATH}/${keyHash}`);

      try {
        const usedSnap = await usedRef.once('value');
        if (usedSnap.val()) {
          res.status(200).json({ valid: false, error: 'License key already used.' });
          return;
        }

        const verifyBody = new URLSearchParams();
        if (productId) verifyBody.append('product_id', productId);
        else if (productPermalink) verifyBody.append('product_permalink', productPermalink);
        verifyBody.append('license_key', licenseKey);
        verifyBody.append('increment_uses_count', 'true');

        const verifyHeaders: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
        if (gumroadToken) verifyHeaders['Authorization'] = `Bearer ${gumroadToken}`;

        const gumroadRes = await fetch('https://api.gumroad.com/v2/licenses/verify', {
          method: 'POST',
          headers: verifyHeaders,
          body: verifyBody.toString(),
        });

        let gumroadData: { success?: boolean; uses?: number; message?: string };
        const contentType = gumroadRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          gumroadData = (await gumroadRes.json()) as typeof gumroadData;
        } else {
          const text = await gumroadRes.text();
          console.error('Gumroad API returned non-JSON:', gumroadRes.status, text.slice(0, 300));
          gumroadData = { success: false, message: gumroadRes.status === 404 ? 'License key not found.' : 'Gumroad API error.' };
        }

        if (!gumroadRes.ok || !gumroadData.success) {
          const msg = gumroadData.message || 'Invalid or expired license key.';
          res.status(200).json({ valid: false, error: msg });
          return;
        }

        await usedRef.set({ used: true, usedAt: Date.now() });
        res.status(200).json({ valid: true });
      } catch (e) {
        console.error('License validate failed:', e);
        res.status(500).json({ valid: false, error: 'Validation failed. Please try again.' });
      }
      return;
    }

    // POST /api/survey/submit — rate-limited survey response (Admin SDK write)
    if ((path.endsWith('/survey/submit') || path === '/survey/submit') && req.method === 'POST') {
      try {
        const result = await submitSurveyResponse(req.body, getClientIp(req), db);
        res.status(200).json({ ok: true, id: result.id });
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        if (msg === 'RATE_LIMIT') {
          res.status(429).json({ error: 'Too many submissions from this network. Please try again later.' });
          return;
        }
        if (msg === 'INVALID') {
          res.status(400).json({ error: 'Invalid survey payload.' });
          return;
        }
        console.error('Survey submit error:', e);
        res.status(500).json({ error: 'Failed to submit survey.' });
      }
      return;
    }

    // GET /api/survey/stats — public aggregates only
    if ((path.endsWith('/survey/stats') || path === '/survey/stats') && req.method === 'GET') {
      try {
        const stats = await getPublicSurveyStats();
        res.set('Cache-Control', 'public, max-age=60');
        res.json(stats);
      } catch (e) {
        console.error('Survey stats error:', e);
        res.status(500).json({ error: 'Failed to load stats', participantCount: 0, countriesCount: 0, charts: [] });
      }
      return;
    }

    // GET /api/survey/export — public aggregate CSV (not raw responses)
    if ((path.endsWith('/survey/export') || path === '/survey/export') && req.method === 'GET') {
      try {
        const stats = await getPublicSurveyStats();
        const csv = publicAggregatesToCsv(stats);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="vibe_survey_aggregates.csv"');
        res.status(200).send(csv);
      } catch (e) {
        console.error('Survey export error:', e);
        res.status(500).json({ error: 'Failed to export' });
      }
      return;
    }

    // GET /api/desktop-installers — availability for Windows + macOS download buttons
    if ((path.endsWith('/desktop-installers') || path === '/desktop-installers') && req.method === 'GET') {
      try {
        const bucketId =
          process.env.DESKTOP_STORAGE_BUCKET?.trim() ||
          process.env.GCLOUD_STORAGE_BUCKET?.trim();
        const bucket = bucketId ? getStorage().bucket(bucketId) : getStorage().bucket();
        const winPath =
          process.env.DESKTOP_INSTALLER_PATH || 'installers/WebMCP_Scanner_Installer.msi';
        const macPath =
          process.env.DESKTOP_MAC_INSTALLER_PATH || 'installers/WebMCP_Scanner_macOS.zip';
        const macGithubFallback =
          process.env.DESKTOP_MAC_GITHUB_DOWNLOAD_URL ||
          'https://github.com/potatowater-dev/WebMCP-Scanner-Desktop/releases/download/macos-preview/WebMCP_Scanner_macOS.zip';
        const [[winExists], [macExists]] = await Promise.all([
          bucket.file(winPath).exists(),
          bucket.file(macPath).exists(),
        ]);
        let macGithubOk = process.env.DESKTOP_MAC_ALLOW_GITHUB_FALLBACK === 'true';
        if (!macExists && !macGithubOk) {
          try {
            const head = await fetch(macGithubFallback, { method: 'HEAD', redirect: 'follow' });
            macGithubOk = head.ok;
          } catch {
            macGithubOk = false;
          }
        }
        const macAvailable = !!macExists || macGithubOk;
        res.set('Cache-Control', 'public, max-age=60');
        res.json({
          windows: {
            available: !!winExists,
            platform: 'windows',
            downloadUrl: '/api/download-installer?platform=windows',
            fileName: process.env.DESKTOP_INSTALLER_DOWNLOAD_NAME || 'WebMCP_Scanner_Installer.msi',
            label: 'Windows 10/11 (64-bit)',
          },
          mac: {
            available: macAvailable,
            platform: 'mac',
            downloadUrl: macExists
              ? '/api/download-installer?platform=mac'
              : macGithubFallback,
            fileName: process.env.DESKTOP_MAC_INSTALLER_DOWNLOAD_NAME || 'WebMCP_Scanner_macOS.zip',
            label: 'macOS 12+ (Apple Silicon & Intel)',
          },
        });
      } catch (e) {
        console.error('desktop-installers error:', e);
        res.status(500).json({ error: 'Failed to check installer availability' });
      }
      return;
    }

    // GET /api/download-installer?platform=windows|mac&sale_id=XXX
    if ((path.endsWith('/download-installer') || path === '/download-installer') && req.method === 'GET') {
      const rawUrl = req.url || (req as { originalUrl?: string }).originalUrl || '';
      const params = rawUrl.includes('?') ? new URLSearchParams(rawUrl.split('?')[1]) : new URLSearchParams();
      const saleId = params.get('sale_id')?.trim();
      const platformRaw = (params.get('platform') || 'windows').trim().toLowerCase();
      const platform = platformRaw === 'mac' || platformRaw === 'macos' || platformRaw === 'osx' ? 'mac' : 'windows';
      const gumroadToken = process.env.GUMROAD_ACCESS_TOKEN;
      const storagePath =
        platform === 'mac'
          ? process.env.DESKTOP_MAC_INSTALLER_PATH || 'installers/WebMCP_Scanner_macOS.zip'
          : process.env.DESKTOP_INSTALLER_PATH || 'installers/WebMCP_Scanner_Installer.msi';
      const downloadFileName =
        platform === 'mac'
          ? process.env.DESKTOP_MAC_INSTALLER_DOWNLOAD_NAME || 'WebMCP_Scanner_macOS.zip'
          : process.env.DESKTOP_INSTALLER_DOWNLOAD_NAME || 'WebMCP_Scanner_Installer.msi';

      const dlIp = getClientIp(req);
      const ipOk = await checkDownloadIpBurstLimit(dlIp);
      if (!ipOk) {
        res.status(429).json({
          error: 'Too many download requests. Please wait a few minutes and try again.',
        });
        return;
      }

      // Free installers: no Gumroad. Set DESKTOP_FREE_DOWNLOAD=false to require purchase flow only.
      const freeDownload = process.env.DESKTOP_FREE_DOWNLOAD !== 'false';

      // Stream from Storage (avoids V4 signed URL + IAM signBlob issues on Cloud Functions).
      const sendInstallerDownload = async (): Promise<void> => {
        const bucketId =
          process.env.DESKTOP_STORAGE_BUCKET?.trim() ||
          process.env.GCLOUD_STORAGE_BUCKET?.trim();
        const bucket = bucketId ? getStorage().bucket(bucketId) : getStorage().bucket();
        const file = bucket.file(storagePath);
        const [exists] = await file.exists();
        if (!exists) {
          console.error(`Installer missing: gs://${bucket.name}/${storagePath}`);
          res.status(503).json({
            error:
              platform === 'mac'
                ? 'macOS build is not on the server yet. Check back shortly — CI is packaging WebMCP_Scanner_macOS.zip.'
                : 'Installer file is not on the server yet. Upload it to Firebase Storage at the path configured as DESKTOP_INSTALLER_PATH (default: installers/WebMCP_Scanner_Installer.msi), then try again.',
          });
          return;
        }
        const safeName = downloadFileName.replace(/"/g, '');
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        try {
          await pipeline(file.createReadStream(), res);
          void recordSuccessfulInstallerStream();
        } catch (e) {
          console.error('Installer stream error:', e);
          if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to send installer. Please try again.' });
          }
        }
      };

      if (freeDownload) {
        await sendInstallerDownload();
        return;
      }

      // --- Paid-only path (DESKTOP_FREE_DOWNLOAD=false) — restore Gumroad gate ---
      if (!saleId) {
        res.status(400).json({ error: 'Missing sale_id. Complete your purchase first.' });
        return;
      }
      if (!gumroadToken) {
        console.error('GUMROAD_ACCESS_TOKEN not configured');
        res.status(503).json({ error: 'Download not configured. Please contact support.' });
        return;
      }
      if (process.env.DESKTOP_APP_AVAILABLE !== 'true') {
        res.status(503).json({ error: 'The desktop app isn\'t available yet. Check back soon.' });
        return;
      }

      try {
        const gumroadRes = await fetch(`https://api.gumroad.com/v2/sales?id=${encodeURIComponent(saleId)}`, {
          headers: { Authorization: `Bearer ${gumroadToken}` },
        });
        const gumroadData = (await gumroadRes.json()) as { success?: boolean; sale?: { id: string } };
        if (!gumroadRes.ok || !gumroadData.success || !gumroadData.sale) {
          res.status(403).json({ error: 'Invalid or expired purchase. Please complete your purchase first.' });
          return;
        }

        const saleOk = await consumeSaleDownloadSlot(saleId);
        if (!saleOk) {
          res.status(429).json({
            error:
              'Download limit reached for this purchase (try again in 24 hours or contact support if you need a new link).',
          });
          return;
        }

        await sendInstallerDownload();
      } catch (e) {
        console.error('Download installer error:', e);
        res.status(500).json({ error: 'Failed to send installer. Please try again.' });
      }
      return;
    }

    // GET /api/hikayat/challenge - anti-bot token (rate limited)
    if (path.includes('hikayat/challenge') && req.method === 'GET') {
      if (!isAllowedWebRequest(req)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const ua = String(req.headers['user-agent'] || '');
      if (ua.length < 8) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const chIp = getClientIp(req);
      const chOk = await checkHikayatRateLimit(chIp, ':challenge', 30, 15 * 60 * 1000);
      if (!chOk) {
        res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
        return;
      }
      const challenge = createHikayatChallenge(chIp);
      res.set('Cache-Control', 'no-store, max-age=0');
      res.json(challenge);
      return;
    }

    // POST /api/hikayat/generate - custom Arabic story (rate limited + anti-bot)
    if ((path.includes('hikayat') || path.endsWith('/hikayat/generate')) && req.method === 'POST') {
      if (!isAllowedWebRequest(req)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const ua = String(req.headers['user-agent'] || '');
      if (ua.length < 8) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const hikayatIp = getClientIp(req);
      const rateCheck = await checkHikayatRateLimits(hikayatIp);
      if (!rateCheck.ok) {
        const msg = rateCheck.reason === 'hour'
          ? `Hourly limit reached (${HIKAYAT_RATE_LIMIT_MAX} custom stories per hour). Try again in about an hour, or use a ready-made story from the catalog.`
          : `Daily limit reached (${HIKAYAT_DAILY_MAX} custom stories per day). Try again tomorrow, or use a ready-made story from the catalog.`;
        res.status(429).json({ error: msg, limit: rateCheck.reason });
        return;
      }
      const parsed = HikayatGenerateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request' });
        return;
      }
      const { grade, topic, theme, focusWords, challengeToken, honeypot, clientTs } = parsed.data;
      if (honeypot && honeypot.length > 0) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      if (!verifyHikayatChallenge(hikayatIp, challengeToken, clientTs)) {
        res.status(403).json({ error: 'Security check failed. Refresh the page and try again.' });
        return;
      }
      if (isSuspiciousHikayatTopic(topic)) {
        res.status(400).json({ error: 'Invalid topic. Please describe a story in plain language.' });
        return;
      }
      const skipAppCheck = process.env.SKIP_APPCHECK_FOR_HIKAYAT === 'true';
      const appCheckToken = req.headers['x-firebase-appcheck'] as string | undefined;
      if (!skipAppCheck && appCheckToken) {
        try {
          await getAppCheck().verifyToken(appCheckToken);
        } catch {
          res.status(403).json({ error: 'Security verification failed. Please refresh and try again.' });
          return;
        }
      }
      const result = await generateHikayatStory(grade, topic, theme, focusWords);
      if (result.story) {
        res.json(result.story);
      } else {
        res.status(result.status).json({ error: result.error ?? 'Generation failed' });
      }
      return;
    }

    // POST /api/admin/smart-test — private quality comparison. Not linked in the nav.
    if (path.includes('/admin/smart-test')) {
      if (!adminKeyOk(req.headers['x-admin-key'])) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (!isAllowedWebRequest(req)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'POST only' });
        return;
      }
      const body = req.body as { url?: unknown; backend?: unknown };
      const target = typeof body?.url === 'string' ? body.url.trim() : '';
      const backend = body?.backend === 'google' ? 'google' : 'local';
      if (!target) {
        res.status(400).json({ error: 'url is required' });
        return;
      }
      try {
        const scanned = await runScoredScan(target);
        const failing = scanned.checks.filter((c) => c.status === 'fail' || c.status === 'warn');
        const notes = notesForFailingChecks(failing.map((c) => c.id));
        const debug: {
          backend: 'local' | 'google';
          model?: string;
          rawText?: string;
          durationMs?: number;
          ollamaConfigured: boolean;
          notes: { id: string; note: string }[];
          billed: boolean;
        } = {
          backend,
          ollamaConfigured: ollamaConfigured(),
          notes,
          billed: backend === 'google',
        };
        let smartRecommendations: SmartRecommendation[] = [];
        let smartMeta: SmartMeta;
        if (backend === 'local') {
          const localStarted = Date.now();
          if (!ollamaConfigured()) {
            smartMeta = {
              status: 'gemini_error',
              detail: 'OLLAMA_BASE_URL is not set on the function. Local model was not called.',
              durationMs: 0,
            };
          } else if (failing.length === 0) {
            smartMeta = { status: 'no_failing_checks', durationMs: 0 };
          } else {
            const noteBlock = notes.map((n) => `## ${n.id}\n${n.note}`).join('\n\n');
            const checksSummary = failing.map((c) => `- ${c.id}: ${c.status} - ${c.details || ''} - ${c.recommendation || ''}`).join('\n');
            const prompt = `You write SMART scan fixes. Use the notes. Do not invent checks that passed.
Return ONLY a JSON array of at most 5 objects with checkId, section, issue, suggestedFix, and priority (high, medium, or low).

Notes:
${noteBlock || '(no note for these ids)'}

URL: ${target}
Failing checks:
${checksSummary}

HTML snippet:
${scanned.html.slice(0, 4000)}`;
            try {
              const local = await callLocalSmartModel(prompt);
              debug.rawText = local.text;
              debug.model = local.model;
              debug.durationMs = local.durationMs;
              const parsed = parseSmartJson(local.text);
              if (!local.text) {
                smartMeta = { status: 'empty_text', detail: local.model, durationMs: local.durationMs };
              } else if (!parsed) {
                smartMeta = { status: 'invalid_json', detail: local.model, durationMs: local.durationMs };
              } else {
                smartRecommendations = parsed;
                smartMeta = { status: 'ok', detail: `local:${local.model}`, durationMs: local.durationMs };
              }
            } catch (e) {
              const detail = e instanceof Error ? e.message : String(e);
              debug.durationMs = Date.now() - localStarted;
              debug.model = LOCAL_SMART_MODEL;
              smartMeta = { status: 'gemini_error', detail: detail.slice(0, 500), durationMs: debug.durationMs };
            }
          }
        } else {
          const googleDebug: { rawText?: string; model?: string } = {};
          const smartResult = await Promise.race([
            generateSmartRecommendations(scanned.html, scanned.checks, target, googleDebug),
            new Promise<{ recommendations: SmartRecommendation[]; meta: SmartMeta }>((_, reject) =>
              setTimeout(() => reject(new Error('SMART timeout')), GEMINI_TIMEOUT_MS)
            ),
          ]).catch((): { recommendations: SmartRecommendation[]; meta: SmartMeta } => ({
            recommendations: [],
            meta: { status: 'timeout', durationMs: GEMINI_TIMEOUT_MS },
          }));
          smartRecommendations = smartResult.recommendations;
          smartMeta = smartResult.meta;
          debug.rawText = googleDebug.rawText;
          debug.model = googleDebug.model || smartResult.meta.detail;
          debug.durationMs = smartResult.meta.durationMs;
        }
        res.json({
          url: target,
          totalScore: scanned.totalScore,
          summary: scanned.summary,
          checks: scanned.checks.map((c) => ({
            id: c.id,
            name: c.name,
            status: c.status,
            score: c.score,
            details: c.details,
            recommendation: c.recommendation,
          })),
          smartRecommendations,
          smartMeta,
          debug,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Scan failed';
        const status = /private|invalid url|could not fetch|timed out/i.test(msg) ? 400 : 500;
        res.status(status).json({ error: msg });
      }
      return;
    }

    // POST /api/scan - run scan (rate limited)
    if (req.method !== 'POST' || !path.endsWith('scan')) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const clientIp = getClientIp(req);
    const parsed = ScanRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Request' });
      return;
    }
    const { url, authToken, smart: smartRequested, advanced, scanType: bodyScanType, privateScan: privateRequested, scope, runtime, localOnly } = parsed.data;
    const smart = Boolean(smartRequested) && !localOnly;
    const privateScan = Boolean(privateRequested) || Boolean(localOnly);

    // SMART mode: require App Check (unless SKIP_APPCHECK_FOR_SMART) and enforce 3/day limit
    if (smart) {
      const skipAppCheck = process.env.SKIP_APPCHECK_FOR_SMART === 'true';
      const appCheckToken = req.headers['x-firebase-appcheck'] as string | undefined;
      if (!skipAppCheck) {
        if (!appCheckToken) {
          res.status(401).json({ error: 'SMART scan requires App Check. Please refresh and try again.' });
          return;
        }
        try {
          await getAppCheck().verifyToken(appCheckToken);
        } catch {
          res.status(401).json({ error: 'App Check verification failed. Please refresh and try again.' });
          return;
        }
      }
      const smartAllowed = await checkSmartRateLimit(clientIp);
      if (!smartAllowed) {
        res.status(429).json({
          error: 'SMART scan limit: 2 per day. Resets at midnight.',
        });
        return;
      }
      // SMART scans use their own 3/day limit; do not count toward regular 10/15 min
    } else {
      // Regular/Advanced: 10 scans per 15 min per IP
      const allowed = await checkScanRateLimit(clientIp);
      if (!allowed) {
        res.status(429).json({
          error: 'Rate limit exceeded. Maximum 10 scans per 15 minutes. Please try again later.',
        });
        return;
      }
    }
    try {
      if (!isSafeUrl(url)) {
        res.status(400).json({ error: 'Invalid URL. Private or internal IPs are not allowed.' });
        return;
      }
      try {
        await assertPublicHttpUrl(url);
      } catch {
        res.status(400).json({ error: 'Invalid URL. Private or internal IPs are not allowed.' });
        return;
      }
      const startTime = Date.now();
      let html = '';
      try {
        const headers: Record<string, string> = { 'User-Agent': 'WebMCP-Scanner/1.0 (AI-Compatibility-Check)' };
        if (authToken) headers['Authorization'] = authToken;
        const response = await fetchWithTimeout(url, { headers });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        html = await response.text();
      } catch (e: unknown) {
        const msg = e instanceof Error && e.name === 'AbortError' ? 'Connection timed out' : 'Could not fetch URL';
        res.status(400).json({ error: `${msg}. Ensure it is public and accessible.` });
        return;
      }
      const duration = Date.now() - startTime;
      const agentText = extractAgentText(html);
      const tokenEstimate = Math.ceil(agentText.length / 4);

      const [robots, llms, manifest, semantic, structured, perf, a11y, aiSeo, metaTags, contentDensity, linkHealth, readability] = await Promise.all([
        checkRobotsTxt(url, authToken),
        checkLlmsTxt(url, authToken),
        checkMcpManifest(url, html, authToken),
        checkSemanticHtml(html),
        checkStructuredData(html),
        checkPerformance(duration),
        checkAccessibility(html, authToken),
        checkAiSeo(url, html, authToken),
        checkMetaTags(html),
        checkContentDensity(html, agentText),
        checkLinkHealth(url, html, authToken),
        checkReadability(agentText),
      ]);

      const checks: CheckResult[] = [manifest, llms, aiSeo, metaTags, structured, semantic, contentDensity, readability, linkHealth, robots, perf, a11y];
      const isHttps = url.startsWith('https');
      checks.push({
        id: 'security',
        name: 'Transport Security',
        description: 'Checks for HTTPS.',
        status: isHttps ? 'pass' : 'fail',
        score: isHttps ? 10 : 0,
        details: isHttps ? 'Uses HTTPS.' : 'Uses HTTP (Insecure).',
        explanation: 'HTTPS encrypts traffic and ensures data integrity. AI agents and users expect secure connections. HTTP is deprecated for production.',
        recommendation: isHttps ? 'Keep using HTTPS. Ensure certificates are valid and auto-renew.' : 'Enable HTTPS. Use Let\'s Encrypt or your host\'s SSL. Redirect HTTP to HTTPS.',
      });

      let scanType: ScanType = bodyScanType ?? (!!smart ? 'smart' : !!advanced ? 'advanced' : 'regular');
      if (!!smart) scanType = 'smart';
      const weights =
        scanType === 'smart' ? SMART_WEIGHTS
        : scanType === 'advanced' ? ADVANCED_WEIGHTS
        : STANDARD_WEIGHTS;
      let totalScore = 0;
      for (const check of checks) {
        const maxRaw = MAX_RAW_SCORE[check.id] ?? 10;
        const weight = weights[check.id] ?? 0;
        const weightedScore = maxRaw > 0 ? (check.score / maxRaw) * weight : 0;
        check.score = Math.round(weightedScore * 10) / 10;
        totalScore += check.score;
      }
      totalScore = Math.round(totalScore * 10) / 10;

      let summary = '';
      if (totalScore >= 90) summary = 'Excellent (AI Native).';
      else if (totalScore >= 75) summary = 'Good (AI Ready).';
      else if (totalScore >= 60) summary = 'Fair (Human Focused).';
      else summary = 'Poor (Opaque).';

      const extended = await attachExtendedScan(url, html, checks, { authToken, scope, runtime: runtime ?? Boolean(advanced || smart), localOnly });
      const extendedChecks = extended.checks;
      const responseBody: ScanResponse = {
        url,
        totalScore,
        checks: extendedChecks,
        summary: `${summary} WebMCP ${Number((extended.pillars as { webmcp?: { score?: number } }).webmcp?.score ?? 0)} · MCP ${Number((extended.pillars as { mcp?: { score?: number } }).mcp?.score ?? 0)} · AI SEO ${Number((extended.pillars as { aiSeo?: { score?: number } }).aiSeo?.score ?? 0)}`,
        agentView: agentText,
        tokenEstimate,
        pillars: extended.pillars,
        runtime: extended.runtime,
        safety: extended.safety,
        scope: scope || 'all',
        privacy: {
          localOnly: Boolean(localOnly),
          aiUsed: Boolean(smart),
          disclosure: localOnly
            ? 'Local-only mode: SMART/Gemini was not used. The public web scanner still fetches the URL on our servers; use the CLI --local --path workflow for a fully offline workspace scan.'
            : smart
              ? 'SMART mode sent derived page context to Google AI services to generate recommendations. Standard and Advanced scans do not call Gemini.'
              : 'This scan did not call Gemini. Page content was fetched by WebMCP Scan servers to run checks.',
        },
      };
      if (smart) {
        const recsPromise = generateSmartRecommendations(html, extendedChecks, url);
        const timeoutPromise = new Promise<{ recommendations: SmartRecommendation[]; meta: SmartMeta }>((_, reject) =>
          setTimeout(() => reject(new Error('SMART timeout')), GEMINI_TIMEOUT_MS)
        );
        const smartResult = await Promise.race([recsPromise, timeoutPromise]).catch((e) => {
          if (e instanceof Error && e.message === 'SMART timeout') {
            console.warn('SMART scan: timed out after 15s, returning without AI recommendations');
          }
          return { recommendations: [], meta: { status: 'timeout' as const, durationMs: GEMINI_TIMEOUT_MS } };
        });
        responseBody.smartRecommendations = validateSmartRecommendations(
          smartResult.recommendations,
          {
            scope: scope || 'all',
            checks: extendedChecks,
            mcpServerHint: extended.discovered.mcpServerHint,
            webmcpToolsFound: extended.discovered.webmcpTools.length > 0,
          },
        );
        responseBody.smartMeta = smartResult.meta;
        console.log('SMART meta:', responseBody.smartMeta);
      }
      if (!privateScan) {
        await upsertLeaderboard(url, totalScore, scanType);
      }
      // Only count successful scans toward quota; failed scans do not consume limit
      if (smart) {
        await incrementSmartRateLimit(clientIp);
      } else {
        await incrementScanRateLimit(clientIp);
      }
      res.json(responseBody);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Internal error' });
    }
  });

export const pruneStaleRateLimits = onSchedule(
  {
    schedule: 'every day 05:00',
    timeZone: 'Etc/UTC',
    memory: '256MiB',
    timeoutSeconds: 120,
  },
  async () => {
    const r = await pruneStaleRateLimitData();
    console.log('pruneStaleRateLimits', r);
  }
);
