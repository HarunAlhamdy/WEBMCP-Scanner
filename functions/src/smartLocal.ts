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
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #fff; color: #18181b; font: 15px/1.5 ui-sans-serif, system-ui, sans-serif; }
  header { border-bottom: 1px solid #e4e4e7; }
  header .bar { max-width: 1080px; margin: 0 auto; padding: 14px 20px; display: flex; align-items: center; gap: 10px; }
  .mark { font-weight: 800; letter-spacing: -0.03em; }
  .badge { background: #957fef; color: white; border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 10px; }
  main { max-width: 1080px; margin: 0 auto; padding: 28px 20px 72px; }
  h1 { font-size: 32px; line-height: 1.15; letter-spacing: -0.03em; margin: 0 0 8px; }
  .lead { color: #52525b; margin: 0 0 20px; }
  .card { background: #fff; border: 1px solid #e4e4e7; border-radius: 16px; padding: 16px; box-shadow: 0 1px 2px rgba(0,0,0,.04); }
  label { display: block; font-size: 12px; font-weight: 600; color: #71717a; margin: 10px 0 6px; }
  input { width: 100%; border: 1px solid #e4e4e7; background: #fafafa; border-radius: 12px; padding: 12px 14px; font-size: 15px; }
  input:focus { outline: 2px solid #957fef; border-color: transparent; background: #fff; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  button { border-radius: 999px; padding: 10px 16px; font-weight: 650; cursor: pointer; font-size: 14px; }
  button:disabled { opacity: .55; cursor: default; }
  .primary { background: #957fef; color: white; border: 0; }
  .dark { background: #18181b; color: white; border: 0; }
  .ghost { background: #fffbeb; color: #78350f; border: 1px solid #fcd34d; }
  .err { color: #b91c1c; min-height: 1.2em; }
  .grid { display: grid; grid-template-columns: 1fr; gap: 16px; margin-top: 18px; }
  @media (min-width: 860px) { .grid.two { grid-template-columns: 1fr 1fr; } }
  .panel h2 { margin: 0; font-size: 18px; }
  .score { font-size: 42px; font-weight: 800; letter-spacing: -0.04em; margin: 8px 0 0; }
  .meta { color: #52525b; font-size: 13px; }
  .pill { display: inline-block; border-radius: 999px; padding: 2px 8px; font-size: 12px; font-weight: 700; }
  .ok { background: #dcfce7; color: #166534; }
  .bad { background: #fee2e2; color: #991b1b; }
  .warn { background: #fef3c7; color: #92400e; }
  .pass { color: #307351; }
  .fail { color: #b91c1c; }
  .check { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid #f4f4f5; font-size: 14px; }
  .fix { border: 1px solid #ede9fe; background: #faf8ff; border-radius: 12px; padding: 10px 12px; margin-top: 8px; }
  .fix b { font-size: 13px; }
  pre { white-space: pre-wrap; word-break: break-word; background: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px; padding: 8px; font-size: 12px; }
  details { margin-top: 10px; }
  summary { cursor: pointer; color: #52525b; font-size: 13px; }
</style>
</head>
<body>
<header><div class="bar"><span class="mark">WebMCP</span><span class="badge">Admin</span></div></header>
<main>
  <h1>Compare SMART models</h1>
  <p class="lead">Same scan, two answers. Local Qwen is free. Google uses Vertex and can bill. The score comes from the checks, not the model.</p>
  <div class="card">
    <label>Admin key</label>
    <input id="key" type="password" autocomplete="off" />
    <label>Site to scan</label>
    <input id="url" value="https://example.com" />
    <div class="row">
      <button class="primary" id="both" type="button">Compare both</button>
      <button class="dark" id="local" type="button">Local Qwen only</button>
      <button class="ghost" id="google" type="button">Google only</button>
    </div>
  </div>
  <p class="err" id="err"></p>
  <div class="grid" id="grid"></div>
</main>
<script>
const keyEl = document.getElementById("key");
const urlEl = document.getElementById("url");
const errEl = document.getElementById("err");
const grid = document.getElementById("grid");
const saved = {};
keyEl.value = sessionStorage.getItem("webmcp-admin-key") || "";
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function(c) {
    return ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"})[c];
  });
}
function targetUrl() {
  var t = urlEl.value.trim();
  if (t && !/^https?:\/\//i.test(t)) t = "https://" + t;
  return t;
}
function pill(status) {
  var cls = status === "ok" ? "ok" : (status === "invalid_json" || status === "gemini_error" || status === "timeout" ? "bad" : "warn");
  return '<span class="pill ' + cls + '">' + esc(status) + "</span>";
}
function card(title, data) {
  var meta = data.smartMeta || {};
  var debug = data.debug || {};
  var recs = data.smartRecommendations || [];
  var checks = data.checks || [];
  var fixes = recs.map(function(r) {
    return '<div class="fix"><b>' + esc(r.checkId) + "</b> · " + esc(r.section) + " · " + esc(r.priority) + "<div>" + esc(r.issue) + "</div><pre>" + esc(r.suggestedFix) + "</pre></div>";
  }).join("") || "<p class='meta'>No parsed fixes. Open the raw text.</p>";
  var rows = checks.map(function(c) {
    var cls = c.status === "pass" ? "pass" : (c.status === "fail" ? "fail" : "warn");
    return '<div class="check"><span>' + esc(c.name) + '</span><span class="' + cls + '">' + esc(c.status) + " · " + esc(c.score) + "</span></div>";
  }).join("");
  return '<section class="card panel"><h2>' + title + "</h2><div class='score'>" + esc(data.totalScore) + "</div><div class='meta'>" + esc(data.summary) + "</div><p>" + pill(meta.status) + " <span class='meta'>" + esc(meta.durationMs == null ? "" : meta.durationMs + " ms") + " " + esc(debug.model || "") + "</span></p><p class='meta'>" + (debug.billed ? "Called Google." : "Did not call Google.") + (debug.ollamaConfigured ? " Laptop URL is set." : " Laptop URL is not set.") + "</p><h3>Fixes</h3>" + fixes + "<h3>Checks</h3>" + rows + "<details><summary>Raw model text</summary><pre>" + esc(debug.rawText || "(none)") + "</pre></details></section>";
}
function render() {
  var keys = Object.keys(saved);
  grid.className = "grid" + (keys.length > 1 ? " two" : "");
  grid.innerHTML = keys.map(function(k) { return card(k === "local" ? "Local Qwen 7B" : "Google Vertex", saved[k]); }).join("");
}
async function run(backend) {
  errEl.textContent = "";
  sessionStorage.setItem("webmcp-admin-key", keyEl.value);
  var buttons = document.querySelectorAll("button");
  buttons.forEach(function(b) { b.disabled = true; });
  try {
    var res = await fetch("/api/admin/smart-test", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Key": keyEl.value },
      body: JSON.stringify({ url: targetUrl(), backend: backend })
    });
    var data = await res.json();
    if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
    saved[backend] = data;
    render();
  } catch (e) {
    errEl.textContent = e.message || "Request failed";
  } finally {
    buttons.forEach(function(b) { b.disabled = false; });
  }
}
document.getElementById("local").onclick = function() { saved.google = undefined; delete saved.google; run("local"); };
document.getElementById("google").onclick = function() { delete saved.local; run("google"); };
document.getElementById("both").onclick = async function() { delete saved.local; delete saved.google; await run("local"); if (!errEl.textContent) await run("google"); };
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
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) parsed = [parsed];
  if (!Array.isArray(parsed)) return null;
  const out: { checkId: string; section: string; issue: string; suggestedFix: string; priority: 'high' | 'medium' | 'low' }[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { checkId?: unknown; section?: unknown; issue?: unknown; suggestedFix?: unknown; priority?: unknown };
    const checkId = typeof row.checkId === 'number' ? String(row.checkId) : row.checkId;
    if (
      typeof checkId === 'string' &&
      typeof row.section === 'string' &&
      typeof row.issue === 'string' &&
      typeof row.suggestedFix === 'string' &&
      (row.priority === 'high' || row.priority === 'medium' || row.priority === 'low')
    ) {
      out.push({
        checkId,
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
      options: { temperature: 0.2, num_ctx: 2048, num_predict: 700 },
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
