/**
 * Local SMART notes and Ollama call for the admin quality test.
 * Retrieval is by failed check id. The public scan does not use this.
 */

export const LOCAL_SMART_MODEL = process.env.OLLAMA_SMART_MODEL || 'qwen2.5:7b-instruct';

const NOTES: Record<string, string> = {
  'llms-txt':
    'Pass: a public /llms.txt in markdown with site purpose, important URLs, and API docs. Fail fix: add that file at the site root and link key pages. Do not invent a CMS plugin.',
  'mcp-manifest':
    'Pass: /.well-known/mcp.json or <link rel="mcp" href="..."> describing a live MCP server. Fail fix: add the file only if an MCP server exists. Do not treat mcp.json as browser WebMCP.',
  'webmcp-declarative':
    'Pass: forms use toolname and tooldescription. Fail fix: annotate agent-facing forms. llms.txt does not replace this.',
  'webmcp-imperative':
    'Pass: page scripts call document.modelContext.registerTool or navigator.modelContext.registerTool. Fail fix: register tools after feature detection.',
  'tool-safety':
    'Pass: tool descriptions are plain actions and mutating tools set readOnlyHint/destructiveHint or consequentialHint. Fail fix: remove injectable instructions and add safety annotations.',
  robots:
    'Pass: /robots.txt is reachable and does not Disallow: / for GPTBot, ClaudeBot, or PerplexityBot if AI access is wanted. Fail fix: add User-agent rules that allow those bots on public pages.',
  'semantic-html':
    'Pass: one h1, a main landmark, and sections with headings. Fail fix: wrap primary content in <main> and give the page a single h1. Show a short HTML snippet.',
  'structured-data':
    'Pass: valid JSON-LD in the page that matches visible content. Fail fix: add a script type="application/ld+json" for the real page type (WebSite, Article, or Organization).',
  'meta-tags':
    'Pass: robots meta does not noindex the page, and description is present. Fail fix: remove noindex/nofollow if the page should be read, and add a description.',
  'ai-seo':
    'Pass: sitemap.xml exists and title plus meta description are present. Fail fix: add the missing title, description, or a sitemap URL.',
  accessibility:
    'Pass: a viewport meta tag and alt text on content images. Fail fix: add the viewport tag and describe images that convey meaning.',
  'content-density':
    'Pass: enough readable text versus markup. Fail fix: add real sentences in the main content. Do not recommend keyword stuffing.',
  'link-health':
    'Pass: internal links return a successful status. Fail fix: repair or remove the broken hrefs named in the check details.',
  performance:
    'Pass: the HTML response is reasonably fast. Fail fix: name the measured time and suggest caching or a smaller HTML document. Do not invent a CDN bill.',
  security:
    'Pass: the URL is https. Fail fix: turn on HTTPS and redirect http to https.',
  readability:
    'Pass: sentences are short enough for an agent to quote. Fail fix: split long sentences in the main text.',
};

export function notesForFailingChecks(ids: string[]): { id: string; note: string }[] {
  const out: { id: string; note: string }[] = [];
  for (const id of ids) {
    const note = NOTES[id];
    if (note) out.push({ id, note });
  }
  return out;
}

export function parseSmartJson(text: string): { checkId: string; section: string; issue: string; suggestedFix: string; priority: 'high' | 'medium' | 'low' }[] | null {
  let raw = String(text).trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) raw = fenced[1].trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start < 0 || end <= start) return null;
    try {
      parsed = JSON.parse(raw.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed)) return null;
  const out: { checkId: string; section: string; issue: string; suggestedFix: string; priority: 'high' | 'medium' | 'low' }[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { checkId?: unknown; section?: unknown; issue?: unknown; suggestedFix?: unknown; priority?: unknown };
    if (
      typeof row.checkId === 'string' &&
      typeof row.section === 'string' &&
      typeof row.issue === 'string' &&
      typeof row.suggestedFix === 'string' &&
      (row.priority === 'high' || row.priority === 'medium' || row.priority === 'low')
    ) {
      out.push({
        checkId: row.checkId,
        section: row.section,
        issue: row.issue,
        suggestedFix: row.suggestedFix,
        priority: row.priority,
      });
    }
  }
  return out.length > 0 ? out : null;
}

export function ollamaConfigured(): boolean {
  return Boolean(process.env.OLLAMA_BASE_URL && process.env.OLLAMA_BASE_URL.trim());
}

export async function callLocalSmartModel(prompt: string): Promise<{ text: string; model: string; durationMs: number }> {
  const base = (process.env.OLLAMA_BASE_URL || '').trim().replace(/\/$/, '');
  if (!base) throw new Error('OLLAMA_BASE_URL is not set');
  const model = LOCAL_SMART_MODEL;
  const started = Date.now();
  const response = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      options: { temperature: 0.2, num_ctx: 2048, num_predict: 400 },
      prompt,
    }),
    signal: AbortSignal.timeout(45_000),
  });
  const durationMs = Date.now() - started;
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama HTTP ${response.status}: ${body.slice(0, 300)}`);
  }
  const data = (await response.json()) as { response?: string };
  return { text: typeof data.response === 'string' ? data.response : '', model, durationMs };
}
