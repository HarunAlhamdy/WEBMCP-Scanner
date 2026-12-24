import { findInventedKeys, validateJsonLd, validateLlmsTxt, validateMcpManifest } from './schema';
import type { CheckResult, ScanScope, SmartRecommendation } from './types';

export interface SmartValidateContext {
  scope?: ScanScope;
  checks: CheckResult[];
  mcpServerHint: boolean;
  webmcpToolsFound: boolean;
}

function extractJsonCandidate(text: string): unknown | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const startObj = raw.indexOf('{');
  const startArr = raw.indexOf('[');
  const start = startObj === -1 ? startArr : startArr === -1 ? startObj : Math.min(startObj, startArr);
  if (start < 0) return null;
  const slice = raw.slice(start);
  try {
    return JSON.parse(slice);
  } catch {
    const end = Math.max(slice.lastIndexOf('}'), slice.lastIndexOf(']'));
    if (end > 0) {
      try {
        return JSON.parse(slice.slice(0, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function checkById(checks: CheckResult[], id: string): CheckResult | undefined {
  return checks.find((c) => c.id === id);
}

export function validateSmartRecommendations(
  recs: SmartRecommendation[],
  ctx: SmartValidateContext,
): SmartRecommendation[] {
  const out: SmartRecommendation[] = [];
  for (const rec of recs) {
    const notes: string[] = [];
    let suggestedFix = rec.suggestedFix;
    let issue = rec.issue;
    const invented = findInventedKeys(suggestedFix);
    if (invented.length) {
      notes.push(`Removed or flagged non-standard properties: ${invented.join(', ')}.`);
    }

    const json = extractJsonCandidate(suggestedFix);
    if (json && rec.checkId.includes('structured')) {
      const issues = validateJsonLd(json);
      if (issues.length) notes.push(...issues.map((i) => i.message));
    }
    if (json && (rec.checkId.includes('mcp') || /mcp\.json/i.test(suggestedFix))) {
      const issues = validateMcpManifest(json);
      if (issues.length) notes.push(...issues.map((i) => `${i.path}: ${i.message}`));
    }
    if (/llms\.txt/i.test(suggestedFix) && suggestedFix.length > 40 && !suggestedFix.includes('<')) {
      const issues = validateLlmsTxt(suggestedFix.replace(/```[\s\S]*?```/g, (m) => m.replace(/```(?:markdown)?/g, '')));
      if (issues.length && rec.checkId.includes('llms')) notes.push(...issues.map((i) => i.message));
    }

    if ((rec.checkId === 'mcp-manifest' || rec.checkId === 'mcp-schema') && !ctx.mcpServerHint) {
      notes.push('No live MCP server was detected. A manifest file alone does not make tools callable.');
      suggestedFix =
        'Only publish /.well-known/mcp.json after an MCP server or agent workflow can answer tool calls. If you need browser agents to act on the page, add WebMCP forms or document.modelContext.registerTool instead of a placeholder mcp.json.';
      issue = 'Server-side MCP discovery is missing, and no MCP server was detected.';
    }

    if (rec.checkId === 'llms-txt' && ctx.scope === 'webmcp') {
      notes.push('llms.txt helps AI crawlers; it does not register Chrome WebMCP tools.');
    }

    if (rec.checkId.startsWith('webmcp') && /llms\.txt|robots\.txt/i.test(suggestedFix) && !/modelContext|toolname/i.test(suggestedFix)) {
      notes.push('Fix mentioned crawler files for a WebMCP check. Browser tools need form attributes or registerTool.');
      suggestedFix = `${suggestedFix}\n\nNote: llms.txt and robots.txt help AI SEO. They do not implement document.modelContext or toolname/tooldescription.`;
    }

    const related = checkById(ctx.checks, rec.checkId);
    if (related?.status === 'pass') {
      notes.push('Related check already passed; treat this suggestion as optional.');
    }

    const validated = notes.length === 0 && invented.length === 0;
    out.push({
      ...rec,
      issue,
      suggestedFix,
      validated,
      validationNotes: notes.length ? notes : undefined,
    });
  }
  return out;
}

export function smartPromptGuardrails(): string {
  return `Rules:
- Distinguish three pillars: (1) Browser WebMCP = document.modelContext/navigator.modelContext + toolname/tooldescription. (2) Server-side MCP = a live MCP server plus /.well-known/mcp.json. (3) AI SEO = llms.txt, robots.txt, JSON-LD.
- Do not recommend mcp.json unless an MCP server or agent workflow exists. Explain the backing server requirement.
- Do not treat a high llms.txt score as WebMCP completion.
- Use only standard properties. Do not invent keys such as webmcpVersion, aiScore, or llmManifest.
- JSON-LD must include @context and @type. Tool objects need name, description, and inputSchema.
- Prefer small, local fixes over new files the site does not need.`;
}
