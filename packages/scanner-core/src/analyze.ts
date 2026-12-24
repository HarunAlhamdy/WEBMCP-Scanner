import { extractScriptUrls } from './html';
import { checkMcpEndpoint, checkMcpManifestPresence, checkMcpSchema, discoverMcp } from './mcp';
import { scorePillars } from './pillars';
import { runRuntimeScan, runtimeCheck, skippedRuntime } from './runtime';
import { auditToolSafety, safetyCheckFromReport } from './safety';
import type { AnalyzeInput, AnalyzeResult, CheckResult, FetchLike, RuntimeTool } from './types';
import {
  checkDeclarative,
  checkImperative,
  checkWebMcpManifest,
  checkWebMcpSchema,
  findDeclarativeForms,
  toolsFromDeclarative,
} from './webmcp';
import { validateLlmsTxt } from './schema';

async function defaultFetch(url: string, init?: { headers?: Record<string, string>; method?: string }) {
  const response = await fetch(url, { method: init?.method || 'GET', headers: init?.headers, redirect: 'follow' });
  return {
    ok: response.ok,
    status: response.status,
    text: () => response.text(),
    headers: { get: (name: string) => response.headers.get(name) },
  };
}

async function fetchScripts(url: string, html: string, fetchImpl: FetchLike, authToken?: string): Promise<string[]> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = authToken;
  const scripts: string[] = [];
  for (const scriptUrl of extractScriptUrls(html, url)) {
    try {
      const res = await fetchImpl(scriptUrl, { headers });
      if (!res.ok) continue;
      const text = await res.text();
      scripts.push(text.slice(0, 200_000));
    } catch {
      /* ignore */
    }
  }
  return scripts;
}

async function checkLlmsFull(url: string, fetchImpl: FetchLike, authToken?: string): Promise<CheckResult> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = authToken;
  try {
    const res = await fetchImpl(new URL('/llms-full.txt', url).toString(), { headers });
    if (res.ok) {
      const text = await res.text();
      const issues = validateLlmsTxt(text);
      return {
        id: 'llms-full',
        name: 'llms-full.txt',
        description: 'Checks optional expanded AI crawler context.',
        status: issues.length ? 'warn' : 'pass',
        score: issues.length ? 6 : 10,
        pillar: 'aiSeo',
        details: issues.length ? issues.map((i) => i.message).join(' ') : 'Found /llms-full.txt.',
        explanation: 'llms-full.txt is an optional longer companion to llms.txt for AI crawlers. It is not a WebMCP runtime API.',
        recommendation: 'Keep llms-full.txt accurate if you publish it. It does not register browser tools.',
      };
    }
  } catch {
    /* optional file */
  }
  return {
    id: 'llms-full',
    name: 'llms-full.txt',
    description: 'Checks optional expanded AI crawler context.',
    status: 'warn',
    score: 4,
    pillar: 'aiSeo',
    details: '/llms-full.txt not found (optional).',
    explanation: 'llms-full.txt is optional. llms.txt is the usual short crawler summary.',
    recommendation: 'Add llms-full.txt only if you want a longer crawler briefing. Do not add it as a substitute for WebMCP tools.',
  };
}

export async function analyzeExtensions(input: AnalyzeInput): Promise<AnalyzeResult> {
  const fetchImpl = input.fetchImpl || defaultFetch;
  const extraScripts = input.extraScripts || (await fetchScripts(input.url, input.html, fetchImpl, input.authToken));
  const declarative = checkDeclarative(input.html);
  const imperative = checkImperative(input.html, extraScripts);
  const webmcpManifest = await checkWebMcpManifest(input.url, (u) => fetchImpl(u, input.authToken ? { headers: { Authorization: input.authToken } } : undefined));
  const mcp = await discoverMcp(input.url, input.html, fetchImpl, input.authToken);
  const mcpPresence = checkMcpManifestPresence(mcp);
  const mcpSchema = checkMcpSchema(mcp);
  const mcpEndpoint = await checkMcpEndpoint(mcp, fetchImpl);
  const llmsFull = await checkLlmsFull(input.url, fetchImpl, input.authToken);

  let runtime = skippedRuntime(
    input.runtime
      ? undefined
      : 'Live Chromium runtime was not requested. Static HTML/JS inspection still ran.',
  );
  if (input.runtime) {
    runtime = await runRuntimeScan(input.url);
  }

  const htmlForDeclarative = input.html;
  const runtimeTools = runtime.tools;
  const schema = checkWebMcpSchema(htmlForDeclarative, runtimeTools);
  const discoveredTools: RuntimeTool[] = [
    ...toolsFromDeclarative(findDeclarativeForms(htmlForDeclarative)),
    ...runtimeTools,
  ];
  const safety = auditToolSafety(discoveredTools, htmlForDeclarative);
  const checks: CheckResult[] = [
    declarative,
    imperative,
    schema,
    webmcpManifest,
    runtimeCheck(runtime),
    mcpPresence,
    mcpSchema,
    mcpEndpoint,
    llmsFull,
    safetyCheckFromReport(safety),
  ];

  return {
    checks,
    pillars: scorePillars(checks),
    runtime,
    safety,
    discovered: {
      webmcpTools: discoveredTools,
      mcpManifestFound: mcp.found,
      mcpServerHint: Boolean(mcp.endpoint) || mcp.found,
      llmsTxtFound: false,
    },
  };
}

export function mergePillarsWithLegacy(legacyChecks: CheckResult[], extra: AnalyzeResult): AnalyzeResult {
  const legacyIds = new Set(legacyChecks.map((c) => c.id));
  const withoutDupes = extra.checks.filter((c) => !legacyIds.has(c.id));
  const combined = [...legacyChecks, ...withoutDupes];
  const remapped = combined.map((check) => {
    if (check.id === 'mcp-manifest') {
      return {
        ...check,
        name: 'Server-side MCP manifest',
        pillar: 'mcp' as const,
        explanation:
          check.explanation ||
          'Server-side MCP discovery is separate from browser WebMCP (document.modelContext) and from AI SEO files.',
      };
    }
    if (['llms-txt', 'robots', 'structured-data', 'ai-seo', 'meta-tags', 'semantic-html'].includes(check.id)) {
      return { ...check, pillar: check.pillar || 'aiSeo' };
    }
    return check;
  });
  return {
    ...extra,
    checks: remapped,
    pillars: scorePillars(remapped),
  };
}
