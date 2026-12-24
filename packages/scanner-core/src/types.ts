export type CheckStatus = 'pass' | 'fail' | 'warn';
export type PillarId = 'webmcp' | 'mcp' | 'aiSeo';
export type ScanScope = 'all' | 'webmcp' | 'mcp' | 'ai-seo';
export type CheckPillar = PillarId | 'safety' | 'runtime' | 'quality';

export interface CheckResult {
  id: string;
  name: string;
  description: string;
  status: CheckStatus;
  score: number;
  details?: string;
  explanation?: string;
  recommendation?: string;
  pillar?: CheckPillar;
}

export interface PillarScore {
  id: PillarId;
  name: string;
  score: number;
  status: CheckStatus;
  summary: string;
  checkIds: string[];
}

export interface RuntimeTool {
  name: string;
  description?: string;
  source: 'imperative' | 'declarative';
  inputSchema?: unknown;
  annotations?: Record<string, unknown>;
}

export interface RuntimeReport {
  ran: boolean;
  engine: 'playwright-chromium' | 'none';
  reason: string;
  durationMs?: number;
  hydrated?: boolean;
  tools: RuntimeTool[];
  consoleErrors: string[];
  pageErrors: string[];
  declarativeForms: number;
}

export interface SafetyFinding {
  id: string;
  severity: 'high' | 'medium' | 'low';
  toolName?: string;
  message: string;
}

export interface SafetyReport {
  status: CheckStatus;
  findings: SafetyFinding[];
}

export interface SmartRecommendation {
  checkId: string;
  section: string;
  issue: string;
  suggestedFix: string;
  priority: 'high' | 'medium' | 'low';
  validated?: boolean;
  validationNotes?: string[];
}

export interface FetchLike {
  (url: string, init?: { headers?: Record<string, string>; method?: string }): Promise<{
    ok: boolean;
    status: number;
    text: () => Promise<string>;
    headers?: { get(name: string): string | null };
  }>;
}

export interface AnalyzeInput {
  url: string;
  html: string;
  scope?: ScanScope;
  runtime?: boolean;
  localOnly?: boolean;
  authToken?: string;
  fetchImpl?: FetchLike;
  extraScripts?: string[];
}

export interface AnalyzeResult {
  checks: CheckResult[];
  pillars: Record<PillarId, PillarScore>;
  runtime: RuntimeReport;
  safety: SafetyReport;
  discovered: {
    webmcpTools: RuntimeTool[];
    mcpManifestFound: boolean;
    mcpServerHint: boolean;
    llmsTxtFound: boolean;
  };
}

export const PILLAR_CHECK_IDS: Record<PillarId, string[]> = {
  webmcp: [
    'webmcp-declarative',
    'webmcp-imperative',
    'webmcp-runtime',
    'webmcp-schema',
    'webmcp-manifest',
  ],
  mcp: ['mcp-manifest', 'mcp-schema', 'mcp-endpoint'],
  aiSeo: ['llms-txt', 'llms-full', 'robots', 'structured-data', 'ai-seo', 'meta-tags'],
};
