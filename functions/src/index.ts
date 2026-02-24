/**
 * Firebase Cloud Function: WebMCP Scan API + Stats API
 * POST /api/scan - run scan (rate limited: 10 per 15 min per IP)
 * GET /api/stats - get visits and scans counts
 * POST /api/stats/visit - increment visits
 * POST /api/stats/scan - increment scans (body: { count: number })
 */

import * as crypto from 'crypto';
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as cheerio from 'cheerio';
import { z } from 'zod';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.database();
const STATS_PATH = 'webmcp/stats';
const RATE_LIMIT_PATH = 'webmcp/ratelimit';
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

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

/** Returns true if allowed, false if rate limited. */
async function checkScanRateLimit(ip: string): Promise<boolean> {
  const key = hashIp(ip);
  const ref = db.ref(`${RATE_LIMIT_PATH}/${key}`);
  const result = await ref.transaction((cur) => {
    const now = Date.now();
    const data = cur ?? { count: 0, windowStart: now };
    const windowStart = typeof data.windowStart === 'number' ? data.windowStart : now;
    const count = typeof data.count === 'number' ? data.count : 0;

    if (now - windowStart >= RATE_LIMIT_WINDOW_MS) {
      return { count: 1, windowStart: now };
    }
    if (count >= RATE_LIMIT_MAX) {
      return undefined; // abort - rate limited
    }
    return { count: count + 1, windowStart };
  });
  return result.committed;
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

const ScanRequestSchema = z.object({
  url: z.string().url(),
  authToken: z.string().optional(),
});

interface CheckResult {
  id: string;
  name: string;
  description: string;
  status: 'pass' | 'fail' | 'warn';
  score: number;
  details?: string;
}

interface SiteHealth {
  totalPagesScanned: number;
  totalBrokenLinks: number;
  pagesWithIssues: string[];
}

interface ScanResponse {
  url: string;
  totalScore: number;
  checks: CheckResult[];
  summary: string;
  agentView: string;
  tokenEstimate: number;
  siteHealth?: SiteHealth;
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

function isSafeUrl(inputUrl: string): boolean {
  try {
    const u = new URL(inputUrl);
    const hostname = u.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return false;
    if (hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.startsWith('172.')) return false;
    if (hostname.includes('internal')) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeout = 8000) {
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
  return { id: 'readability', name: 'AI Readability', description: 'Checks if content is concise.', status, score, details };
}

async function checkRobotsTxt(baseUrl: string, authToken?: string): Promise<CheckResult> {
  try {
    const robotsUrl = new URL('/robots.txt', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;
    const response = await fetchWithTimeout(robotsUrl, { headers });
    if (!response.ok) {
      return { id: 'robots', name: 'Robots.txt', description: 'Checks robots.txt.', status: 'warn', score: 2, details: 'robots.txt not found.' };
    }
    return { id: 'robots', name: 'Robots.txt', description: 'Checks robots.txt.', status: 'pass', score: 5, details: 'robots.txt accessible.' };
  } catch {
    return { id: 'robots', name: 'Robots.txt', description: 'Checks robots.txt.', status: 'fail', score: 0, details: 'Failed to fetch robots.txt.' };
  }
}

async function checkLlmsTxt(baseUrl: string, authToken?: string): Promise<CheckResult> {
  try {
    const llmsUrl = new URL('/llms.txt', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;
    const response = await fetchWithTimeout(llmsUrl, { headers });
    if (response.ok) {
      return { id: 'llms-txt', name: 'llms.txt', description: 'Checks for /llms.txt.', status: 'pass', score: 10, details: 'Found /llms.txt file.' };
    }
    return { id: 'llms-txt', name: 'llms.txt', description: 'Checks for /llms.txt.', status: 'fail', score: 0, details: '/llms.txt not found.' };
  } catch {
    return { id: 'llms-txt', name: 'llms.txt', description: 'Checks for /llms.txt.', status: 'fail', score: 0, details: 'Error checking /llms.txt.' };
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
  if (found) {
    return { id: 'mcp-manifest', name: 'WebMCP Manifest', description: 'Checks for WebMCP manifest.', status: 'pass', score: 15, details: 'Found WebMCP manifest.' };
  }
  return { id: 'mcp-manifest', name: 'WebMCP Manifest', description: 'Checks for WebMCP manifest.', status: 'fail', score: 0, details: 'No WebMCP manifest found.' };
}

async function checkSemanticHtml(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const mains = $('main').length;
  const navs = $('nav').length;
  const articles = $('article').length;
  const h1s = $('h1').length;
  let score = (mains > 0 ? 3 : 0) + (navs > 0 ? 2 : 0) + (articles > 0 ? 2 : 0) + (h1s === 1 ? 3 : h1s > 1 ? 1 : 0);
  score = Math.min(10, score);
  return {
    id: 'semantic-html',
    name: 'Semantic HTML',
    description: 'Checks semantic tags.',
    status: score >= 7 ? 'pass' : score > 3 ? 'warn' : 'fail',
    score,
    details: `main: ${mains}, nav: ${navs}, article: ${articles}, h1: ${h1s}`,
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
  return {
    id: 'structured-data',
    name: 'Structured Data',
    description: 'Checks JSON-LD/OpenGraph.',
    status: score >= 8 ? 'pass' : score >= 5 ? 'warn' : 'fail',
    score,
    details: score > 0 ? 'Found structured data.' : 'No structured data found.',
  };
}

async function checkContentDensity(html: string, text: string): Promise<CheckResult> {
  const ratio = html.length > 0 ? text.length / html.length : 0;
  const pct = (ratio * 100).toFixed(1);
  const status: 'pass' | 'warn' | 'fail' = ratio >= 0.15 ? 'pass' : ratio >= 0.1 ? 'warn' : 'fail';
  const score = ratio >= 0.15 ? 10 : ratio >= 0.1 ? 5 : 0;
  return { id: 'content-density', name: 'Content Density', description: 'Text to code ratio.', status, score, details: `Ratio: ${pct}%.` };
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
  if (links.length === 0) return { id: 'link-health', name: 'Link Health', description: 'Internal links.', status: 'pass', score: 10, details: 'No internal links.' };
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
  return { id: 'link-health', name: 'Link Health', description: 'Internal links.', status: broken === 0 ? 'pass' : broken < 3 ? 'warn' : 'fail', score, details: `${broken}/${links.length} broken.` };
}

async function checkPerformance(duration: number): Promise<CheckResult> {
  const score = duration < 500 ? 10 : duration < 1500 ? 5 : 0;
  const status: 'pass' | 'warn' | 'fail' = score === 10 ? 'pass' : score === 5 ? 'warn' : 'fail';
  return { id: 'performance', name: 'Performance', description: 'Response time.', status, score, details: `${duration.toFixed(0)}ms` };
}

async function checkAccessibility(html: string, authToken?: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const viewport = $('meta[name="viewport"]').length > 0;
  const images = $('img');
  const imagesWithAlt = $('img[alt]').length;
  let score = (viewport ? 2 : 0) + (images.length === 0 ? 2 : imagesWithAlt / images.length >= 0.8 ? 2 : 0);
  if (authToken) score = Math.round((score / 4) * 10);
  return { id: 'accessibility', name: 'Accessibility', description: 'Viewport, alt text.', status: score >= 8 ? 'pass' : score >= 5 ? 'warn' : 'fail', score: Math.min(10, score), details: viewport ? 'Viewport found.' : 'Missing viewport.' };
}

async function checkMetaTags(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const robots = $('meta[name="robots"]').attr('content') || '';
  let score = robots.includes('noai') || robots.includes('noimageai') ? 0 : robots.includes('noindex') ? 0 : 3;
  return { id: 'meta-tags', name: 'Meta Tag Permissions', description: 'Robots meta.', status: score >= 3 ? 'pass' : score > 0 ? 'warn' : 'fail', score, details: robots || 'No robots meta.' };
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
  return { id: 'ai-seo', name: 'AI SEO', description: 'Sitemap, meta.', status: score >= 6 ? 'pass' : score >= 2 ? 'warn' : 'fail', score, details: `Score: ${score}` };
}

export const api = functions
  .runWith({ timeoutSeconds: 60, memory: '512MB' })
  .https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type');
      res.status(204).send('');
      return;
    }

    const path = (req.path || req.url || '').split('?')[0];

    // GET /api/stats - return visits and scans
    if (path.endsWith('/stats') && path !== '/api/scan' && req.method === 'GET') {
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

    // POST /api/scan - run scan (rate limited)
    if (req.method !== 'POST' || !path.endsWith('scan')) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    // Rate limit: 10 scans per 15 min per IP (reload-safe)
    const clientIp = getClientIp(req);
    const allowed = await checkScanRateLimit(clientIp);
    if (!allowed) {
      res.status(429).json({
        error: 'Rate limit exceeded. Maximum 10 scans per 15 minutes. Please try again later.',
      });
      return;
    }
    try {
      const parsed = ScanRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid Request' });
        return;
      }
      const { url, authToken } = parsed.data;
      if (!isSafeUrl(url)) {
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
      });

      const isAdvanced = !!authToken;
      const weights = isAdvanced ? ADVANCED_WEIGHTS : STANDARD_WEIGHTS;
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

      const responseBody: ScanResponse = { url, totalScore, checks, summary, agentView: agentText, tokenEstimate };
      res.json(responseBody);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Internal error' });
    }
  });
