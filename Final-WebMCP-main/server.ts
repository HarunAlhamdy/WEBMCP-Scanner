import express from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import * as cheerio from 'cheerio';
import { fileURLToPath } from 'url';
import path from 'path';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { analyzeExtensions, mergePillarsWithLegacy } from '@webmcp-scanner/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// --- Types & Schemas ---

const ScanRequestSchema = z.object({
  url: z.string().url(),
  authToken: z.string().optional(),
  advanced: z.boolean().optional(),
  smart: z.boolean().optional(),
  scope: z.enum(['all', 'webmcp', 'mcp', 'ai-seo']).optional(),
  runtime: z.boolean().optional(),
  localOnly: z.boolean().optional(),
  privateScan: z.boolean().optional(),
});

interface CheckResult {
  id: string;
  name: string;
  description: string;
  status: 'pass' | 'fail' | 'warn';
  score: number; // 0-10
  details?: string;
}

interface BrokenLinkInfo {
  url: string;
  sourcePage: string;
  status: number | 'error';
}

interface InternalPageScan {
  url: string;
  metaScore: number;
  semanticScore: number;
  metaDetails: string;
  semanticDetails: string;
}

interface SiteHealth {
  totalPagesScanned: number;
  totalBrokenLinks: number;
  pagesWithIssues: string[];
  scannedPageUrls: string[];
  brokenLinksDetail: BrokenLinkInfo[];
  internalPageScans?: InternalPageScan[];
}

interface ScanResponse {
  url: string;
  totalScore: number; // 0-100
  checks: CheckResult[];
  summary: string;
  agentView: string;
  tokenEstimate: number;
  siteHealth?: SiteHealth;
}

// --- Helpers ---

// Basic SSRF Protection
function isSafeUrl(inputUrl: string): boolean {
  try {
    const u = new URL(inputUrl);
    const hostname = u.hostname;
    
    // Block localhost and private IP ranges (string based for simplicity in this env)
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return false;
    if (hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.startsWith('172.')) return false;
    if (hostname.includes('internal')) return false; // Common internal domain pattern
    
    return true;
  } catch {
    return false;
  }
}

// Fetch with Timeout
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeout = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
}

// Extract Agent Text (Clean Text)
function extractAgentText(html: string): string {
  const $ = cheerio.load(html);
  $('script, style, noscript, iframe, svg, link, meta').remove();
  return $('body').text().replace(/\s+/g, ' ').trim();
}

async function checkReadability(text: string): Promise<CheckResult> {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  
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
      details = `Good readability (${avgWordsPerSentence.toFixed(1)} words/sentence). Concise and easy for AI to process.`;
  } else if (avgWordsPerSentence > 25) {
      score = 5;
      status = 'warn';
      details = `Sentences are long (${avgWordsPerSentence.toFixed(1)} words/sentence). Consider simplifying for better AI context retention.`;
  } else {
      score = 5;
      status = 'warn';
      details = `Sentences are very short (${avgWordsPerSentence.toFixed(1)} words/sentence). Content might be fragmented.`;
  }

  return {
      id: 'readability',
      name: 'AI Readability',
      description: 'Checks if content is concise and fact-dense (optimal for AI context windows).',
      status,
      score,
      details
  };
}

// --- Scanning Logic ---

async function checkRobotsTxt(baseUrl: string, authToken?: string): Promise<CheckResult> {
  try {
    const robotsUrl = new URL('/robots.txt', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;

    const response = await fetchWithTimeout(robotsUrl, { headers });
    if (!response.ok) {
      return {
        id: 'robots',
        name: 'Robots.txt',
        description: 'Checks if robots.txt exists and is accessible.',
        status: 'warn',
        score: 2,
        details: 'robots.txt not found or not accessible (404/500).',
      };
    }
    const text = await response.text();
    
    // Parse robots.txt
    const lines = text.split(/\r?\n/);
    const agentRules: Record<string, { path: string, type: 'Allow' | 'Disallow' }[]> = {};
    let currentAgents: string[] = [];
    let hasRulesForCurrent = false;
    
    for (const line of lines) {
        const cleanLine = line.split('#')[0].trim();
        if (!cleanLine) continue;
        
        const firstColon = cleanLine.indexOf(':');
        if (firstColon === -1) continue;
        
        const key = cleanLine.substring(0, firstColon).trim().toLowerCase();
        const value = cleanLine.substring(firstColon + 1).trim();
        
        if (key === 'user-agent') {
            if (hasRulesForCurrent) {
                currentAgents = [];
                hasRulesForCurrent = false;
            }
            currentAgents.push(value.toLowerCase());
        } else if (key === 'allow' || key === 'disallow') {
             hasRulesForCurrent = true;
             if (currentAgents.length === 0) continue;
             const rule = { path: value, type: (key === 'allow' ? 'Allow' : 'Disallow') as 'Allow' | 'Disallow' };
             for (const agent of currentAgents) {
                 if (!agentRules[agent]) agentRules[agent] = [];
                 agentRules[agent].push(rule);
             }
        }
    }

    // Check Logic
    const checkAgent = (agent: string): 'Allowed' | 'Blocked' => {
        let rules = agentRules[agent.toLowerCase()];
        if (!rules) rules = agentRules['*'];
        if (!rules) return 'Allowed'; // Default allow
        
        let allowed = true;
        let longestMatch = -1;
        
        // Check against root '/'
        const targetPath = '/';
        
        for (const rule of rules) {
             // Simple prefix match for robots.txt
             if (targetPath.startsWith(rule.path) || rule.path === '/') {
                 if (rule.path.length > longestMatch) {
                     longestMatch = rule.path.length;
                     allowed = rule.type === 'Allow';
                 }
             }
        }
        return allowed ? 'Allowed' : 'Blocked';
    };

    const gptStatus: 'Allowed' | 'Blocked' = checkAgent('gptbot');
    const ccStatus: 'Allowed' | 'Blocked' = checkAgent('ccbot');
    const googleStatus: 'Allowed' | 'Blocked' = checkAgent('google-extended');
    const wildcardStatus: 'Allowed' | 'Blocked' = checkAgent('*');

    const details = `GPTBot: ${gptStatus}, CCBot: ${ccStatus}, Google-Extended: ${googleStatus}, Wildcard (*): ${wildcardStatus}`;
    
    const isGptAllowed = gptStatus === 'Allowed';
    const isWildcardAllowed = wildcardStatus === 'Allowed';
    
    let status: 'pass' | 'warn' | 'fail' = 'fail';
    let score = 0;

    if (gptStatus === 'Allowed' || wildcardStatus === 'Allowed') {
        status = 'pass';
        score = 5;
    } else {
        // If we are here, wildcardStatus is 'Blocked' AND gptStatus is 'Blocked'
        // But wait, if gptStatus is 'Allowed', we entered the first block.
        // So here gptStatus MUST be 'Blocked'.
        // So checking (gptStatus === 'Allowed') is technically always false here, hence the error.
        
        // We want to check if OTHER bots are allowed even if GPT/Wildcard are blocked.
        if (ccStatus === 'Allowed' || googleStatus === 'Allowed') {
            status = 'warn';
            score = 2;
        } else {
            status = 'fail';
            score = 0;
        }
    }

    return {
      id: 'robots',
      name: 'Robots.txt',
      description: 'Checks if robots.txt exists and allows AI agents.',
      status,
      score,
      details,
    };

  } catch (e) {
    return {
      id: 'robots',
      name: 'Robots.txt',
      description: 'Checks if robots.txt exists.',
      status: 'fail',
      score: 0,
      details: 'Failed to fetch robots.txt.',
    };
  }
}

async function checkLlmsTxt(baseUrl: string, authToken?: string): Promise<CheckResult> {
  try {
    const llmsUrl = new URL('/llms.txt', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;

    const response = await fetchWithTimeout(llmsUrl, { headers });
    if (response.ok) {
      return {
        id: 'llms-txt',
        name: 'llms.txt',
        description: 'Checks for presence of /llms.txt (Standard for AI context).',
        status: 'pass',
        score: 10, // Reduced from 15
        details: 'Found /llms.txt file.',
      };
    }
    return {
      id: 'llms-txt',
      name: 'llms.txt',
      description: 'Checks for presence of /llms.txt.',
      status: 'fail',
      score: 0,
      details: '/llms.txt not found. This affects AI SEO, not browser WebMCP tools.',
    };
  } catch (e) {
    return {
      id: 'llms-txt',
      name: 'llms.txt',
      description: 'Checks for presence of /llms.txt.',
      status: 'fail',
      score: 0,
      details: 'Error checking /llms.txt',
    };
  }
}

async function checkMcpManifest(baseUrl: string, html: string, authToken?: string): Promise<CheckResult> {
  let found = false;
  let details = '';

  // Check HTML link
  const $ = cheerio.load(html);
  const linkMcp = $('link[rel="mcp"], link[rel="model-context-protocol"]');
  if (linkMcp.length > 0) {
    found = true;
    details += 'Found <link rel="mcp"> in HTML head. ';
  }

  // Check well-known
  try {
    const wkUrl = new URL('/.well-known/mcp.json', baseUrl).toString();
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = authToken;

    const response = await fetchWithTimeout(wkUrl, { headers });
    if (response.ok) {
      found = true;
      details += 'Found /.well-known/mcp.json. ';
    }
  } catch (e) {
    // ignore
  }

  if (found) {
    return {
      id: 'mcp-manifest',
      name: 'Server-side MCP manifest',
      description: 'Checks for a server-side MCP manifest or link.',
      status: 'pass',
      score: 15, // Reduced from 20
      details: details.trim(),
    };
  }

  return {
    id: 'mcp-manifest',
    name: 'Server-side MCP manifest',
    description: 'Checks for a server-side MCP manifest or link.',
    status: 'fail',
    score: 0,
    details: 'No MCP manifest found (checked <link> and /.well-known/mcp.json). This is separate from browser WebMCP.',
  };
}

async function checkSemanticHtml(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const articles = $('article').length;
  const navs = $('nav').length;
  const mains = $('main').length;
  const h1s = $('h1').length;

  let score = 0;
  let detailsParts: string[] = [];

  // Main Content (Critical)
  if (mains > 0) {
    score += 3; // Adjusted
    detailsParts.push(`Found ${mains} <main>.`);
  } else {
    detailsParts.push('Missing <main>.');
  }

  // Navigation (Important)
  if (navs > 0) {
    score += 2; // Adjusted
    detailsParts.push(`Found ${navs} <nav>.`);
  } else {
    detailsParts.push('Missing <nav>.');
  }

  // Articles (Good practice)
  if (articles > 0) {
    score += 2; // Adjusted
    detailsParts.push(`Found ${articles} <article>.`);
  }

  // Headings (Structure)
  if (h1s === 1) {
    score += 3; // Adjusted
    detailsParts.push('Found 1 <h1>.');
  } else if (h1s > 1) {
    score += 1; // Penalty for excessive H1s
    detailsParts.push(`Found ${h1s} <h1> tags (Excessive).`);
  } else {
    detailsParts.push('No <h1> found.');
  }

  // Cap score at 10
  score = Math.min(10, score);
  
  // Pass if score is high enough
  const isGood = score >= 7;

  return {
    id: 'semantic-html',
    name: 'Semantic HTML',
    description: 'Checks for semantic tags (main, article, nav, h1) which aid AI parsing.',
    status: isGood ? 'pass' : score > 3 ? 'warn' : 'fail',
    score: score,
    details: detailsParts.join(' '),
  };
}

async function checkStructuredData(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const jsonLdScripts = $('script[type="application/ld+json"]');
  const metaOg = $('meta[property^="og:"]').length;

  let score = 0;
  let details: string[] = [];

  if (jsonLdScripts.length > 0) {
    score += 5;
    details.push(`Found ${jsonLdScripts.length} JSON-LD block(s).`);
    
    let validCount = 0;
    jsonLdScripts.each((i, el) => {
      try {
        const content = $(el).html() || '';
        const json = JSON.parse(content);
        if (json['@context'] && json['@type']) {
            validCount++;
        }
      } catch (e) {
        details.push(`Block ${i+1} has invalid JSON.`);
      }
    });
    
    if (validCount === jsonLdScripts.length) {
        score += 5;
        details.push('All blocks valid.');
    } else if (validCount > 0) {
        score += 2;
        details.push(`${validCount} valid blocks.`);
    } else {
        details.push('No valid blocks (missing @context/@type).');
    }
  } else if (metaOg > 0) {
    score += 5;
    details.push('Found OpenGraph but no JSON-LD.');
  } else {
    details.push('No structured data found.');
  }

  return {
    id: 'structured-data',
    name: 'Structured Data',
    description: 'Checks for valid JSON-LD (preferred) or OpenGraph data.',
    status: score >= 8 ? 'pass' : score >= 5 ? 'warn' : 'fail',
    score,
    details: details.join(' '),
  };
}

async function checkContentDensity(html: string, text: string): Promise<CheckResult> {
  const htmlLen = html.length;
  const textLen = text.length;
  const ratio = htmlLen > 0 ? (textLen / htmlLen) : 0;
  const percentage = (ratio * 100).toFixed(1);
  
  let status: 'pass' | 'warn' | 'fail' = 'fail';
  let score = 0;
  let details = '';

  // CSR Detection Logic
  const $ = cheerio.load(html);
  const hasRootDiv = $('#root, #app, #__next, app-root').length > 0;
  const scriptCount = $('script').length;
  const isCsrSuspect = textLen < 500 && hasRootDiv && scriptCount > 3;

  if (isCsrSuspect) {
      status = 'warn';
      score = 5; // Give partial credit instead of failing
      details = `Client-Side Rendering (CSR) Detected. The scanner found very little text content (${textLen} chars) but detected common SPA root elements. \n\nThis content is likely invisible to simple AI crawlers that do not execute JavaScript. Consider implementing Server-Side Rendering (SSR) or Prerendering for better AI discovery.`;
  } else {
      if (ratio >= 0.15) {
          status = 'pass';
          score = 10;
      } else if (ratio >= 0.10) {
          status = 'warn';
          score = 5;
      }
      details = `Text to Code ratio is ${percentage}%. (Target: >15%)\n\nHigh content density ensures AI agents can efficiently parse your content without wasting token limits on HTML boilerplate. Low density often indicates heavy JavaScript usage or excessive markup, which can confuse crawlers and increase processing costs.`;
  }
  
  return {
      id: 'content-density',
      name: 'Content Density',
      description: 'Ratio of text content to HTML code (Signal-to-Noise).',
      status,
      score,
      details
  };
}

async function checkLinkHealth(baseUrl: string, html: string, authToken?: string, isAdvanced?: boolean): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const links: string[] = [];
  const baseHost = new URL(baseUrl).hostname;
  const headers: Record<string, string> = { 'User-Agent': 'WebMCP-Scanner/1.0 (AI-Compatibility-Check)' };
  if (authToken) headers['Authorization'] = authToken;

  $('a[href]').each((i, el) => {
      if (links.length >= 5) return false; // Stop after 5 links
      const href = $(el).attr('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

      try {
          const absolute = new URL(href, baseUrl);
          if (absolute.hostname === baseHost) {
              links.push(absolute.toString());
          }
      } catch {}
  });
  
  const modeLabel = isAdvanced ? 'Advanced mode' : 'Standard mode';

  if (links.length === 0) {
      return {
          id: 'link-health',
          name: 'Link Health',
          description: `${modeLabel}: Checks validity of internal links.`,
          status: 'pass',
          score: 10,
          details: `No internal links found to check on ${baseUrl}`
      };
  }
  
  let broken = 0;
  const results = await Promise.all(links.map(async (link) => {
      try {
          const res = await fetchWithTimeout(link, { method: 'HEAD', headers }, 3000);
          if (!res.ok) {
              broken++;
              return `❌ ${link} (${res.status})`;
          }
          return `✅ ${link}`;
      } catch {
          broken++;
          return `❌ ${link} (Error)`;
      }
  }));
  
  const score = Math.max(0, 10 - (broken * 2));
  const summary = broken === 0 ? `All ${links.length} checked links are working.` : `${broken}/${links.length} links returned errors.`;
  const sourceNote = `Links checked from: ${baseUrl}`;

  return {
      id: 'link-health',
      name: 'Link Health',
      description: `${modeLabel}: Checks internal links from the scanned page.`,
      status: broken === 0 ? 'pass' : broken < 3 ? 'warn' : 'fail',
      score,
      details: `${sourceNote}\n\n${summary}\n\n${results.join('\n')}`
  };
}

async function checkPerformance(duration: number): Promise<CheckResult> {
  let score = 0;
  let status: 'pass' | 'warn' | 'fail' = 'fail';
  
  if (duration < 500) {
    score = 10;
    status = 'pass';
  } else if (duration < 1500) {
    score = 5;
    status = 'warn';
  }
  
  return {
    id: 'performance',
    name: 'Performance',
    description: 'Server response time (Time to First Byte + Download).',
    status,
    score,
    details: `Response time: ${duration.toFixed(0)}ms`,
  };
}

async function checkAccessibility(html: string, authToken?: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const viewport = $('meta[name="viewport"]').length > 0;
  const images = $('img');
  const imagesWithAlt = $('img[alt]').length;
  
  let score = 0;
  let details: string[] = [];
  
  // Basic Checks
  if (viewport) {
    score += 2;
    details.push('Viewport meta tag found.');
  } else {
    details.push('Missing viewport meta tag.');
  }
  
  if (images.length === 0) {
    score += 2;
    details.push('No images found (N/A).');
  } else {
    const ratio = imagesWithAlt / images.length;
    if (ratio >= 0.8) {
      score += 2;
      details.push(`${imagesWithAlt}/${images.length} images have alt text.`);
    } else {
      details.push(`Only ${imagesWithAlt}/${images.length} images have alt text.`);
    }
  }

  // Advanced Checks (if authToken is present, implying Advanced Mode)
  if (authToken) {
      // 1. Heading Hierarchy
      const headings = $('h1, h2, h3, h4, h5, h6');
      let lastLevel = 0;
      let hierarchyIssues = 0;
      headings.each((i, el) => {
          const level = parseInt(el.tagName.substring(1));
          if (level > lastLevel + 1) {
              hierarchyIssues++;
          }
          lastLevel = level;
      });
      
      if (hierarchyIssues === 0 && headings.length > 0) {
          score += 2;
          details.push('Heading hierarchy is correct.');
      } else if (headings.length === 0) {
          details.push('No headings found.');
      } else {
          details.push(`Found ${hierarchyIssues} skipped heading levels (e.g. h1 -> h3).`);
      }

      // 2. Interactive Elements Labels
      let unlabeledInteractive = 0;
      $('button, a, input[type="submit"], input[type="button"]').each((i, el) => {
          const text = $(el).text().trim();
          const ariaLabel = $(el).attr('aria-label');
          const ariaLabelledBy = $(el).attr('aria-labelledby');
          const title = $(el).attr('title');
          
          if (!text && !ariaLabel && !ariaLabelledBy && !title) {
              unlabeledInteractive++;
          }
      });
      
      if (unlabeledInteractive === 0) {
          score += 2;
          details.push('All interactive elements have names.');
      } else {
          details.push(`Found ${unlabeledInteractive} interactive elements without accessible names.`);
      }

      // 3. Form Labels
      let unlabeledInputs = 0;
      $('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea').each((i, el) => {
          const id = $(el).attr('id');
          const ariaLabel = $(el).attr('aria-label');
          const ariaLabelledBy = $(el).attr('aria-labelledby');
          const hasLabelTag = id ? $(`label[for="${id}"]`).length > 0 : $(el).closest('label').length > 0;
          
          if (!hasLabelTag && !ariaLabel && !ariaLabelledBy) {
              unlabeledInputs++;
          }
      });

      if (unlabeledInputs === 0) {
          score += 1;
          details.push('All form inputs are labeled.');
      } else {
          details.push(`Found ${unlabeledInputs} unlabeled form inputs.`);
      }

      // 4. Landmarks
      const landmarks = $('main, nav, header, footer, [role="main"], [role="navigation"], [role="banner"], [role="contentinfo"]');
      if (landmarks.length >= 2) {
          score += 1;
          details.push('Landmark regions found.');
      } else {
          details.push('Few or no landmark regions found.');
      }

  } else {
      // Scale score for Standard Mode (max 4 -> 10)
      score = Math.round((score / 4) * 10);
      details.push('(Run Advanced Scan for deep accessibility audit)');
  }
  
  return {
    id: 'accessibility',
    name: 'Accessibility Signals',
    description: authToken ? 'Deep accessibility audit (Hierarchy, Labels, Landmarks).' : 'Basic accessibility checks (Viewport, Alt text).',
    status: score >= 8 ? 'pass' : score >= 5 ? 'warn' : 'fail',
    score: Math.min(10, score),
    details: details.join('\n\n'),
  };
}

async function checkMetaTags(html: string): Promise<CheckResult> {
  const $ = cheerio.load(html);
  const robots = $('meta[name="robots"]').attr('content') || '';
  const gptbot = $('meta[name="gptbot"]').attr('content') || '';
  
  let score = 0;
  let details: string[] = [];
  
  // Robots
  if (robots.includes('noai') || robots.includes('noimageai')) {
    score += 0;
    details.push('⛔ "robots" meta tag blocks AI (noai/noimageai).');
  } else if (robots.includes('noindex')) {
    score += 0;
    details.push('⚠️ "robots" meta tag blocks indexing (noindex).');
  } else if (robots.length > 0) {
    score += 3;
    details.push('✅ "robots" meta tag explicitly allows indexing.');
  } else {
    score += 0;
    details.push('No robots meta tag (no explicit allow or block). Add one to clearly permit AI crawlers.');
  }

  // GPTBot
  if (gptbot.includes('noindex')) {
    details.push('⛔ "gptbot" meta tag explicitly blocks GPT.');
  } else if (gptbot) {
    score += 2;
    details.push('✅ Explicit "gptbot" permission found.');
  }
  
  return {
    id: 'meta-tags',
    name: 'Meta Tag Permissions',
    description: 'Checks for robots and GPTBot meta tags to ensure AI crawlers are permitted.',
    status: score >= 3 ? 'pass' : score > 0 ? 'warn' : 'fail',
    score,
    details: details.join(' ') || 'No relevant meta tags found.',
  };
}

async function checkAiSeo(baseUrl: string, html: string, authToken?: string): Promise<CheckResult> {
  let score = 0;
  let details: string[] = [];
  const $ = cheerio.load(html);
  const headers: Record<string, string> = {};
  if (authToken) headers['Authorization'] = authToken;

  // 1. Sitemap (Agents use this to discover pages)
  try {
    const sitemapUrl = new URL('/sitemap.xml', baseUrl).toString();
    const resp = await fetchWithTimeout(sitemapUrl, { method: 'HEAD', headers });
    if (resp.ok) {
      score += 2; // Adjusted
      details.push('Found /sitemap.xml.');
    } else {
      details.push('No /sitemap.xml found at root.');
    }

    // Check for AI-specific sitemap
    const aiSitemapUrl = new URL('/ai-sitemap.xml', baseUrl).toString();
    const aiResp = await fetchWithTimeout(aiSitemapUrl, { method: 'HEAD', headers });
    if (aiResp.ok) {
      score += 3; // Adjusted
      details.push('Found /ai-sitemap.xml (AI-Optimized).');
    } else {
      details.push('Missing /ai-sitemap.xml.');
    }
  } catch (e) {
    details.push('Error checking sitemap.');
  }

  // 2. AI Plugin Manifest (Signal of AI readiness)
  try {
    const pluginUrl = new URL('/.well-known/ai-plugin.json', baseUrl).toString();
    const resp = await fetchWithTimeout(pluginUrl, { method: 'HEAD', headers });
    if (resp.ok) {
      score += 3; // Adjusted
      details.push('Found /.well-known/ai-plugin.json.');
    } else {
      details.push('Missing /.well-known/ai-plugin.json.');
    }
  } catch (e) {
    details.push('Error checking AI plugin manifest.');
  }

  // 3. Meta Description (Context for agents)
  const metaDesc = $('meta[name="description"]').attr('content');
  if (metaDesc && metaDesc.length > 10) {
    score += 2; // Adjusted
    details.push('Found valid meta description.');
  } else {
    details.push('Missing or short meta description.');
  }

  // 4. AI-Relevant Schema (Dataset, APIReference, etc)
  const jsonLdScripts = $('script[type="application/ld+json"]');
  let hasAiSchema = false;
  jsonLdScripts.each((i, el) => {
    const content = $(el).html() || '';
    if (content.includes('"@type": "Dataset"') || 
        content.includes('"@type": "APIReference"') ||
        content.includes('"@type": "SoftwareApplication"') ||
        content.includes('"@type": "TechArticle"')) {
        hasAiSchema = true;
    }
  });

  if (hasAiSchema) {
    score += 5; // Adjusted
    details.push('Found AI-relevant Schema (Dataset/API/TechArticle).');
  }

  return {
    id: 'ai-seo',
    name: 'AI SEO & Discovery',
    description: 'Checks for sitemaps, meta descriptions, and AI-specific schema. Separate from browser WebMCP.',
    status: score >= 12 ? 'pass' : score >= 6 ? 'warn' : 'fail',
    score,
    details: details.join(' '),
  };
}

// Deep Crawl Helper - scans internal pages and runs compliance checks
async function performDeepCrawl(startUrl: string, authToken?: string): Promise<SiteHealth> {
    const visited = new Set<string>();
    const queue = [startUrl];
    const maxPages = 10;
    const maxConcurrency = 3;
    
    let totalBrokenLinks = 0;
    const pagesWithIssues: string[] = [];
    const brokenLinksDetail: BrokenLinkInfo[] = [];
    const internalPageScans: InternalPageScan[] = [];
    
    const baseHost = new URL(startUrl).hostname;
    const headers: Record<string, string> = { 'User-Agent': 'WebMCP-Scanner/1.0 (AI-Compatibility-Check)' };
    if (authToken && authToken.trim()) {
        headers['Authorization'] = authToken;
    }

    async function processUrl(url: string) {
        if (visited.has(url) || visited.size >= maxPages) return;
        visited.add(url);

        try {
            const response = await fetchWithTimeout(url, { headers });
            if (!response.ok) {
                totalBrokenLinks++;
                brokenLinksDetail.push({ url, sourcePage: url, status: response.status });
                return;
            }
            
            const html = await response.text();
            const $ = cheerio.load(html);

            // Check for issues on this page
            const robots = $('meta[name="robots"]').attr('content') || '';
            if (robots.includes('noindex') || robots.includes('noai')) {
                pagesWithIssues.push(`${url} (Blocked: ${robots})`);
            }

            // Extract internal links for queue
            if (visited.size < maxPages) {
                $('a[href]').each((i, el) => {
                    const href = $(el).attr('href');
                    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
                    try {
                        const absolute = new URL(href, startUrl);
                        if (absolute.hostname === baseHost && !visited.has(absolute.toString())) {
                            queue.push(absolute.toString());
                        }
                    } catch {}
                });
            }

            // Check internal links on this page
            const pageLinks: string[] = [];
            $('a[href]').each((i, el) => {
                if (pageLinks.length >= 5) return false;
                const href = $(el).attr('href');
                if (href && !href.startsWith('#') && !href.startsWith('mailto:') && !href.startsWith('tel:')) {
                    try {
                        const absolute = new URL(href, url);
                        if (absolute.hostname === baseHost) {
                            pageLinks.push(absolute.toString());
                        }
                    } catch {}
                }
            });

            for (const link of pageLinks) {
                try {
                    const res = await fetchWithTimeout(link, { method: 'HEAD', headers }, 2000);
                    if (!res.ok) {
                        totalBrokenLinks++;
                        brokenLinksDetail.push({ url: link, sourcePage: url, status: res.status });
                    }
                } catch {
                    totalBrokenLinks++;
                    brokenLinksDetail.push({ url: link, sourcePage: url, status: 'error' });
                }
            }

            // Run compliance checks on this internal page
            const [metaResult, semanticResult] = await Promise.all([
                checkMetaTags(html),
                checkSemanticHtml(html)
            ]);
            internalPageScans.push({
                url,
                metaScore: metaResult.score,
                semanticScore: semanticResult.score,
                metaDetails: metaResult.details || '',
                semanticDetails: semanticResult.details || ''
            });

        } catch (e) {
            // Ignore crawl errors
        }
    }

    // Process queue with concurrency limit
    while (queue.length > 0 && visited.size < maxPages) {
        const batch = queue.splice(0, maxConcurrency);
        await Promise.all(batch.map(url => processUrl(url)));
    }

    return {
        totalPagesScanned: visited.size,
        totalBrokenLinks,
        pagesWithIssues,
        scannedPageUrls: Array.from(visited),
        brokenLinksDetail,
        internalPageScans
    };
}

// --- Server Setup ---

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Security Middleware
  app.use(helmet({
    contentSecurityPolicy: false, // Disable CSP for dev/preview simplicity, enable in strict prod
  }));
  
  // Rate Limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // Limit each IP to 10 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/', limiter);

  app.use(express.json());

  // API Routes
  app.post('/api/scan', async (req, res) => {
    try {
      const { url, authToken, advanced, scope, runtime, localOnly } = ScanRequestSchema.parse(req.body);
      
      // SSRF Check
      if (!isSafeUrl(url)) {
        return res.status(400).json({ error: 'Invalid URL. Private or internal IPs are not allowed.' });
      }

      const startTime = performance.now();
      // 1. Fetch Main Page
      let html = '';
      try {
        const headers: Record<string, string> = {
            'User-Agent': 'WebMCP-Scanner/1.0 (AI-Compatibility-Check)'
        };
        if (authToken) {
            headers['Authorization'] = authToken;
        }

        const response = await fetchWithTimeout(url, { headers });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        html = await response.text();
      } catch (e: any) {
        const msg = e.name === 'AbortError' ? 'Connection timed out' : 'Could not fetch URL';
        return res.status(400).json({ error: `${msg}. Ensure it is public and accessible.` });
      }
      const endTime = performance.now();
      const duration = endTime - startTime;
      const agentText = extractAgentText(html);
      const tokenEstimate = Math.ceil(agentText.length / 4);

      // 2. Run Checks Parallel
      const isAdvanced = advanced === true;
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
          checkLinkHealth(url, html, authToken, isAdvanced),
          checkReadability(agentText)
        ]);

      // 3. Deep Crawl (Advanced Mode Only) - scans internal pages
      let siteHealth: SiteHealth | undefined;
      if (isAdvanced) {
          siteHealth = await performDeepCrawl(url, authToken);
      }

      const checks = [manifest, llms, aiSeo, metaTags, structured, semantic, contentDensity, readability, linkHealth, robots, perf, a11y];
      
      const isHttps = url.startsWith('https');
      const securityCheck: CheckResult = {
        id: 'security',
        name: 'Transport Security',
        description: 'Checks for HTTPS.',
        status: isHttps ? 'pass' : 'fail',
        score: isHttps ? 10 : 0,
        details: isHttps ? 'Uses HTTPS.' : 'Uses HTTP (Insecure).',
      };
      checks.push(securityCheck);

      // Calculate Normalized Score
      // Max possible scores per check:
      // manifest: 15, llms: 10, aiSeo: 15, metaTags: 5, structured: 10, semantic: 10
      // contentDensity: 10, readability: 10, linkHealth: 10, robots: 5, perf: 10, a11y: 10, security: 10
      // Total Max = 130
      const maxPossibleScore = 130;
      const totalRaw = checks.reduce((acc, c) => acc + c.score, 0);
      const normalizedScore = Math.min(100, Math.round((totalRaw / maxPossibleScore) * 100));

      let summary = '';
      if (normalizedScore >= 90) summary = 'Excellent (AI Native). Fully optimized for agents.';
      else if (normalizedScore >= 70) summary = 'Good (AI Ready). Accessible but missing some standards.';
      else if (normalizedScore >= 50) summary = 'Fair (Human Focused). Readable by humans, hard for agents.';
      else summary = 'Poor (Opaque). Difficult for both humans and agents.';

      if (siteHealth) {
          summary += ` Deep scan checked ${siteHealth.totalPagesScanned} pages.`;
      }

      const extra = await analyzeExtensions({
        url,
        html,
        scope,
        runtime: runtime ?? true,
        localOnly,
        authToken,
      });
      const merged = mergePillarsWithLegacy(checks as never, extra);
      const response: ScanResponse & Record<string, unknown> = {
        url,
        totalScore: normalizedScore,
        checks: merged.checks as CheckResult[],
        summary: `${summary} WebMCP ${merged.pillars.webmcp.score} · MCP ${merged.pillars.mcp.score} · AI SEO ${merged.pillars.aiSeo.score}`,
        agentView: agentText,
        tokenEstimate,
        siteHealth,
        pillars: merged.pillars,
        runtime: merged.runtime,
        safety: merged.safety,
        scope: scope || 'all',
        privacy: {
          localOnly: Boolean(localOnly),
          aiUsed: false,
          disclosure: localOnly
            ? 'Local-only mode: no AI APIs were called. Use CLI --path for a fully offline workspace scan.'
            : 'This local server scan did not call Gemini.',
        },
      };

      res.json(response);

    } catch (e) {
      console.error(e);
      res.status(400).json({ error: 'Invalid Request' });
    }
  });

  // Vite Middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production (if built)
    app.use(express.static('dist'));

    // SPA Fallback
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
