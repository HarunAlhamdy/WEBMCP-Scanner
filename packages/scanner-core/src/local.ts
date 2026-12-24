import * as fs from 'fs';
import * as path from 'path';
import { analyzeExtensions } from './analyze';
import { scorePillars } from './pillars';
import { skippedRuntime } from './runtime';
import type { AnalyzeResult, CheckResult } from './types';

function readIfExists(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
  return null;
}

function findHtml(root: string): string | null {
  const candidates = ['index.html', 'public/index.html', 'dist/index.html', 'Final-WebMCP-main/index.html'];
  for (const rel of candidates) {
    const text = readIfExists(path.join(root, rel));
    if (text) return text;
  }
  const walk = (dir: string, depth: number): string | null => {
    if (depth > 3) return null;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(dir, entry.name);
      if (entry.isFile() && entry.name.endsWith('.html')) return fs.readFileSync(full, 'utf8');
      if (entry.isDirectory()) {
        const nested = walk(full, depth + 1);
        if (nested) return nested;
      }
    }
    return null;
  };
  return walk(root, 0);
}

export async function scanLocalWorkspace(root: string): Promise<AnalyzeResult & { html: string; files: Record<string, boolean> }> {
  const html = findHtml(root) || '';
  const files = {
    llms: !!readIfExists(path.join(root, 'llms.txt')) || !!readIfExists(path.join(root, 'public/llms.txt')),
    llmsFull: !!readIfExists(path.join(root, 'llms-full.txt')) || !!readIfExists(path.join(root, 'public/llms-full.txt')),
    robots: !!readIfExists(path.join(root, 'robots.txt')) || !!readIfExists(path.join(root, 'public/robots.txt')),
    mcp: !!readIfExists(path.join(root, '.well-known/mcp.json')) || !!readIfExists(path.join(root, 'public/.well-known/mcp.json')),
    webmcp: !!readIfExists(path.join(root, '.well-known/webmcp.json')) || !!readIfExists(path.join(root, 'public/.well-known/webmcp.json')),
  };

  const fakeFetch = async (url: string) => {
    const u = new URL(url, 'https://local.workspace');
    const rel = u.pathname.replace(/^\//, '');
    const candidates = [path.join(root, rel), path.join(root, 'public', rel)];
    for (const candidate of candidates) {
      const text = readIfExists(candidate);
      if (text !== null) {
        return { ok: true, status: 200, text: async () => text };
      }
    }
    return { ok: false, status: 404, text: async () => '' };
  };

  const extra = await analyzeExtensions({
    url: 'https://local.workspace/',
    html,
    runtime: false,
    localOnly: true,
    fetchImpl: fakeFetch,
    extraScripts: [],
  });

  const legacy: CheckResult[] = [
    {
      id: 'llms-txt',
      name: 'llms.txt',
      description: 'Checks for /llms.txt in the workspace.',
      status: files.llms ? 'pass' : 'fail',
      score: files.llms ? 10 : 0,
      pillar: 'aiSeo',
      details: files.llms ? 'Found llms.txt in the workspace.' : 'llms.txt not found in the workspace.',
    },
    {
      id: 'robots',
      name: 'Robots.txt',
      description: 'Checks for robots.txt in the workspace.',
      status: files.robots ? 'pass' : 'warn',
      score: files.robots ? 5 : 2,
      pillar: 'aiSeo',
      details: files.robots ? 'Found robots.txt.' : 'robots.txt not found.',
    },
    {
      id: 'mcp-manifest',
      name: 'Server-side MCP manifest',
      description: 'Checks for mcp.json in the workspace.',
      status: files.mcp ? 'pass' : 'fail',
      score: files.mcp ? 15 : 0,
      pillar: 'mcp',
      details: files.mcp ? 'Found mcp.json.' : 'No mcp.json in the workspace.',
    },
  ];

  const checks = [...legacy, ...extra.checks.filter((c) => c.id !== 'mcp-manifest' && c.id !== 'llms-full')];
  return {
    ...extra,
    html,
    files,
    checks,
    pillars: scorePillars(checks),
    runtime: skippedRuntime('Local workspace scan reads files only. Use --url with --runtime for live Chromium checks.'),
  };
}
