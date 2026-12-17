/**
 * Local SMART notes and Ollama call for the admin quality test.
 * Retrieval is by failed check id. The public scan does not use this.
 */

export const LOCAL_SMART_MODEL = process.env.OLLAMA_SMART_MODEL || 'qwen2.5:7b-instruct';

export const ADMIN_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>SMART admin test</title>
<style>
  body { font: 15px/1.45 system-ui, sans-serif; margin: 0; background: #fafafa; color: #18181b; }
  main { max-width: 880px; margin: 0 auto; padding: 24px 16px 64px; }
  h1 { font-size: 24px; margin: 0 0 8px; }
  p.note { color: #52525b; }
  label { display: block; font-size: 12px; color: #71717a; margin: 12px 0 4px; }
  input { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid #d4d4d8; border-radius: 8px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0; }
  button { border: 0; border-radius: 8px; padding: 10px 14px; font-weight: 600; cursor: pointer; }
  button.local { background: #18181b; color: white; }
  button.google { background: #fffbeb; color: #78350f; border: 1px solid #fcd34d; }
  button:disabled { opacity: .5; }
  .err { color: #b91c1c; }
  section { background: white; border: 1px solid #e4e4e7; border-radius: 12px; padding: 14px; margin: 14px 0; }
  pre { white-space: pre-wrap; word-break: break-word; background: #18181b; color: #f4f4f5; padding: 12px; border-radius: 8px; max-height: 320px; overflow: auto; font-size: 12px; }
  li { margin: 8px 0; }
</style>
</head>
<body>
<main>
  <h1>SMART admin test</h1>
  <p class="note">Local Qwen does not call Google. Google SMART can bill Vertex. This page is not in the public nav.</p>
  <label>Admin key</label>
  <input id="key" type="password" autocomplete="off" />
  <label>URL</label>
  <input id="url" value="https://example.com" />
  <div class="row">
    <button class="local" id="local" type="button">Run local Qwen (free)</button>
    <button class="google" id="google" type="button">Run Google SMART (bills Vertex)</button>
  </div>
  <p class="err" id="err"></p>
  <div id="out"></div>
</main>
<script>
const keyEl = document.getElementById('key');
const urlEl = document.getElementById('url');
const errEl = document.getElementById('err');
const outEl = document.getElementById('out');
keyEl.value = sessionStorage.getItem('webmcp-admin-key') || '';
async function run(backend, btn) {
  errEl.textContent = '';
  outEl.innerHTML = '';
  sessionStorage.setItem('webmcp-admin-key', keyEl.value);
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  btn.textContent = 'Running…';
  try {
    let target = urlEl.value.trim();
    if (target && !/^https?:\\/\\//i.test(target)) target = 'https://' + target;
    const res = await fetch('/api/admin/smart-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': keyEl.value },
      body: JSON.stringify({ url: target, backend })
    });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.error || ('HTTP ' + res.status); return; }
    const recs = (data.smartRecommendations || []).map(r => '<li><b>' + r.checkId + '</b> · ' + r.section + ' · ' + r.priority + '<br>' + r.issue + '<pre>' + r.suggestedFix + '</pre></li>').join('') || '<p>None parsed.</p>';
    const checks = (data.checks || []).map(c => '<li><b>' + c.name + '</b> · ' + c.status + ' · ' + c.score + '<br>' + (c.details || '') + '</li>').join('');
    const notes = ((data.debug && data.debug.notes) || []).map(n => '<li><code>' + n.id + '</code><br>' + n.note + '</li>').join('') || '<p>No failing checks.</p>';
    const meta = data.smartMeta || {};
    const debug = data.debug || {};
    outEl.innerHTML =
      '<section><h2>' + data.summary + '</h2><p>Score ' + data.totalScore + ' · ' + meta.status +
      (meta.durationMs != null ? ' · ' + meta.durationMs + ' ms' : '') +
      (debug.model ? ' · ' + debug.model : '') + '</p><p>' + (meta.detail || '') + '</p><p>' +
      (debug.billed ? 'This run called Google.' : 'This run did not call Google.') +
      (debug.ollamaConfigured ? ' Local model URL is set.' : ' Local model URL is not set.') + '</p></section>' +
      '<section><h2>AI fixes</h2><ul>' + recs + '</ul></section>' +
      '<section><h2>Checks</h2><ul>' + checks + '</ul></section>' +
      '<section><h2>Notes sent to the local model</h2><ul>' + notes + '</ul></section>' +
      '<section><h2>Raw model text</h2><pre>' + (debug.rawText || '(none)') + '</pre></section>';
  } catch (e) {
    errEl.textContent = e.message || 'Request failed';
  } finally {
    document.getElementById('local').textContent = 'Run local Qwen (free)';
    document.getElementById('google').textContent = 'Run Google SMART (bills Vertex)';
    document.querySelectorAll('button').forEach(b => b.disabled = false);
  }
}
document.getElementById('local').onclick = (e) => run('local', e.target);
document.getElementById('google').onclick = (e) => run('google', e.target);
</script>
</body>
</html>`;

const NOTES: Record<string, string> = {
  'llms-txt':
    'Pass: a public /llms.txt in markdown with site purpose, important URLs, and API docs. Fail fix: add that file at the site root and link key pages. Do not invent a CMS plugin.',
  'mcp-manifest':
    'Pass: /.well-known/mcp.json or <link rel="mcp" href="..."> describing tools, inputs, and flows. Fail fix: publish a small manifest that matches real pages. Do not claim tools the site does not have.',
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
