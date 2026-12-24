declare module '../vendor/scanner-core' {
  export type ScanScope = 'all' | 'webmcp' | 'mcp' | 'ai-seo';
  export interface CheckResult {
    id: string;
    name: string;
    description: string;
    status: 'pass' | 'fail' | 'warn';
    score: number;
    details?: string;
    explanation?: string;
    recommendation?: string;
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
  export function analyzeExtensions(input: {
    url: string;
    html: string;
    scope?: ScanScope;
    runtime?: boolean;
    localOnly?: boolean;
    authToken?: string;
  }): Promise<{
    checks: CheckResult[];
    pillars: Record<string, unknown>;
    runtime: Record<string, unknown>;
    safety: Record<string, unknown>;
    discovered: { mcpServerHint: boolean; webmcpTools: unknown[] };
  }>;
  export function mergePillarsWithLegacy(
    legacyChecks: CheckResult[],
    extra: {
      checks: CheckResult[];
      pillars: Record<string, unknown>;
      runtime: Record<string, unknown>;
      safety: Record<string, unknown>;
      discovered: { mcpServerHint: boolean; webmcpTools: unknown[] };
    },
  ): {
    checks: CheckResult[];
    pillars: Record<string, unknown>;
    runtime: Record<string, unknown>;
    safety: Record<string, unknown>;
    discovered: { mcpServerHint: boolean; webmcpTools: unknown[] };
  };
  export function validateSmartRecommendations(
    recs: SmartRecommendation[],
    ctx: Record<string, unknown>,
  ): SmartRecommendation[];
  export function smartPromptGuardrails(): string;
}
