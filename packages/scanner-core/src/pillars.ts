import type { CheckResult, CheckStatus, PillarId, PillarScore, ScanScope } from './types';
import { PILLAR_CHECK_IDS } from './types';

function statusFromScore(score: number): CheckStatus {
  if (score >= 80) return 'pass';
  if (score >= 50) return 'warn';
  return 'fail';
}

function scoreChecks(checks: CheckResult[], ids: string[]): { score: number; used: string[] } {
  const selected = checks.filter((c) => ids.includes(c.id));
  if (selected.length === 0) return { score: 0, used: [] };
  const max = selected.length * 10;
  const raw = selected.reduce((sum, c) => sum + Math.max(0, Math.min(10, c.score > 10 ? 10 : c.score)), 0);
  // Existing checks may already be weighted below 10; normalize by treating pass=10, warn=5, fail=0 when score looks weighted.
  const normalized = selected.reduce((sum, c) => {
    if (c.status === 'pass') return sum + 10;
    if (c.status === 'warn') return sum + 5;
    return sum;
  }, 0);
  const score = Math.round((normalized / max) * 1000) / 10;
  void raw;
  return { score, used: selected.map((c) => c.id) };
}

const PILLAR_NAMES: Record<PillarId, string> = {
  webmcp: 'Browser WebMCP',
  mcp: 'Server-side MCP',
  aiSeo: 'AI Discoverability / AI SEO',
};

const PILLAR_SUMMARIES: Record<PillarId, (score: number) => string> = {
  webmcp: (score) =>
    score >= 80
      ? 'Browser tools look usable: forms, registerTool, and/or a live runtime pass succeeded.'
      : 'Browser WebMCP is incomplete. llms.txt or an MCP file does not replace document.modelContext or toolname forms.',
  mcp: (score) =>
    score >= 80
      ? 'Server-side MCP discovery and tool schema look consistent.'
      : 'Server-side MCP is missing or unvalidated. Only add mcp.json if a real MCP server can answer tool calls.',
  aiSeo: (score) =>
    score >= 80
      ? 'Crawler-facing AI SEO files and metadata look healthy.'
      : 'AI SEO gaps remain (llms.txt, robots.txt, JSON-LD, or sitemap). This pillar is separate from interactive tools.',
};

export function scorePillars(checks: CheckResult[]): Record<PillarId, PillarScore> {
  const webmcpIds = [...PILLAR_CHECK_IDS.webmcp];
  const mcpIds = [...PILLAR_CHECK_IDS.mcp];
  const aiSeoIds = [...PILLAR_CHECK_IDS.aiSeo, 'semantic-html'];
  const build = (id: PillarId, ids: string[]): PillarScore => {
    const { score, used } = scoreChecks(checks, ids);
    return {
      id,
      name: PILLAR_NAMES[id],
      score,
      status: statusFromScore(score),
      summary: PILLAR_SUMMARIES[id](score),
      checkIds: used,
    };
  };
  return {
    webmcp: build('webmcp', webmcpIds),
    mcp: build('mcp', mcpIds),
    aiSeo: build('aiSeo', aiSeoIds),
  };
}

export function scopedScore(pillars: Record<PillarId, PillarScore>, scope: ScanScope, fallback: number): number {
  if (scope === 'webmcp') return pillars.webmcp.score;
  if (scope === 'mcp') return pillars.mcp.score;
  if (scope === 'ai-seo') return pillars.aiSeo.score;
  const avg = (pillars.webmcp.score + pillars.mcp.score + pillars.aiSeo.score) / 3;
  return Math.round(((avg + fallback) / 2) * 10) / 10;
}

export function pillarHeadline(pillars: Record<PillarId, PillarScore>): string {
  return `WebMCP ${pillars.webmcp.score} · MCP ${pillars.mcp.score} · AI SEO ${pillars.aiSeo.score}`;
}
