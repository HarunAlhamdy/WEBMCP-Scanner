import { extractInlineScripts, loadHtml } from './html';
import { validateJsonSchemaObject, validateToolDefinition } from './schema';
import type { CheckResult, RuntimeTool } from './types';

const REGISTER_RE = /(?:(?:document|navigator)\s*\.\s*)?modelContext\s*\.\s*registerTool\s*\(/g;
const MODEL_CONTEXT_RE = /(?:document|navigator)\s*\.\s*modelContext|\bmodelContext\s*\.\s*registerTool/;

export interface DeclarativeForm {
  name: string;
  description: string;
  autosubmit: boolean;
  fields: { name: string; description?: string }[];
}

export function findDeclarativeForms(html: string): DeclarativeForm[] {
  const $ = loadHtml(html);
  const forms: DeclarativeForm[] = [];
  $('form[toolname], form[toolName]').each((_, el) => {
    const form = $(el);
    const name = (form.attr('toolname') || form.attr('toolName') || '').trim();
    const description = (form.attr('tooldescription') || form.attr('toolDescription') || '').trim();
    const fields: { name: string; description?: string }[] = [];
    form.find('input, select, textarea').each((__, field) => {
      const node = $(field);
      const fieldName = (node.attr('name') || '').trim();
      if (!fieldName) return;
      fields.push({
        name: fieldName,
        description: node.attr('toolparamdescription') || node.attr('toolParamDescription') || undefined,
      });
    });
    forms.push({
      name,
      description,
      autosubmit: form.attr('toolautosubmit') !== undefined || form.attr('toolAutosubmit') !== undefined,
      fields,
    });
  });
  return forms;
}

export function inspectImperativeSource(sources: string[]): {
  registerCalls: number;
  mentionsModelContext: boolean;
  snippets: string[];
} {
  let registerCalls = 0;
  let mentionsModelContext = false;
  const snippets: string[] = [];
  for (const source of sources) {
    if (MODEL_CONTEXT_RE.test(source)) mentionsModelContext = true;
    REGISTER_RE.lastIndex = 0;
    const matches = source.match(REGISTER_RE);
    if (matches) {
      registerCalls += matches.length;
      const idx = source.search(REGISTER_RE);
      if (idx >= 0) snippets.push(source.slice(Math.max(0, idx - 40), idx + 180).replace(/\s+/g, ' '));
    }
  }
  return { registerCalls, mentionsModelContext, snippets: snippets.slice(0, 5) };
}

export function toolsFromDeclarative(forms: DeclarativeForm[]): RuntimeTool[] {
  return forms
    .filter((form) => form.name)
    .map((form) => ({
      name: form.name,
      description: form.description,
      source: 'declarative' as const,
      inputSchema: {
        type: 'object',
        properties: Object.fromEntries(form.fields.map((f) => [f.name, { type: 'string', description: f.description }])),
      },
    }));
}

export function checkDeclarative(html: string): CheckResult {
  const forms = findDeclarativeForms(html);
  const complete = forms.filter((f) => f.name && f.description);
  const incomplete = forms.filter((f) => !f.name || !f.description);
  const explanation =
    'Browser WebMCP can expose HTML forms as tools with toolname and tooldescription. This is separate from llms.txt and from a server-side MCP manifest.';
  if (complete.length > 0 && incomplete.length === 0) {
    return {
      id: 'webmcp-declarative',
      name: 'Declarative WebMCP forms',
      description: 'Checks HTML forms for toolname and tooldescription.',
      status: 'pass',
      score: 10,
      pillar: 'webmcp',
      details: `${complete.length} annotated form(s): ${complete.map((f) => f.name).join(', ')}`,
      explanation,
      recommendation: 'Keep tool names stable and describe the action, not every field. Add toolparamdescription where labels are unclear.',
    };
  }
  if (complete.length > 0 || incomplete.length > 0) {
    return {
      id: 'webmcp-declarative',
      name: 'Declarative WebMCP forms',
      description: 'Checks HTML forms for toolname and tooldescription.',
      status: 'warn',
      score: 5,
      pillar: 'webmcp',
      details: `${complete.length} complete form(s), ${incomplete.length} missing toolname or tooldescription.`,
      explanation,
      recommendation: 'Every agent-facing form needs both toolname and tooldescription. Incomplete annotations unregister the tool.',
    };
  }
  return {
    id: 'webmcp-declarative',
    name: 'Declarative WebMCP forms',
    description: 'Checks HTML forms for toolname and tooldescription.',
    status: 'fail',
    score: 0,
    pillar: 'webmcp',
    details: 'No form[toolname] annotations found in the fetched HTML.',
    explanation,
    recommendation:
      'If agents should submit forms in the browser, add toolname and tooldescription to those forms. Skip this if the site is only a content/SEO property.',
  };
}

export function checkImperative(html: string, extraScripts: string[]): CheckResult {
  const sources = [...extractInlineScripts(html), ...extraScripts];
  const found = inspectImperativeSource(sources);
  const explanation =
    'Interactive WebMCP tools are registered in JavaScript with document.modelContext.registerTool (navigator.modelContext in older Chrome). Static HTML fetches miss tools that appear only after SPA hydration unless a live browser pass runs.';
  if (found.registerCalls > 0) {
    return {
      id: 'webmcp-imperative',
      name: 'Imperative WebMCP registration',
      description: 'Looks for registerTool calls in page scripts.',
      status: 'pass',
      score: 10,
      pillar: 'webmcp',
      details: `Found ${found.registerCalls} registerTool call(s). ${found.snippets[0] || ''}`.trim(),
      explanation,
      recommendation: 'Keep name, description, inputSchema, and execute in each registerTool call. Prefer document.modelContext; keep navigator.modelContext as a fallback.',
    };
  }
  if (found.mentionsModelContext) {
    return {
      id: 'webmcp-imperative',
      name: 'Imperative WebMCP registration',
      description: 'Looks for registerTool calls in page scripts.',
      status: 'warn',
      score: 4,
      pillar: 'webmcp',
      details: 'Scripts mention modelContext but no registerTool call was found in fetched JS.',
      explanation,
      recommendation: 'Register tools with registerTool after feature detection: const ctx = document.modelContext || navigator.modelContext.',
    };
  }
  return {
    id: 'webmcp-imperative',
    name: 'Imperative WebMCP registration',
    description: 'Looks for registerTool calls in page scripts.',
    status: 'fail',
    score: 0,
    pillar: 'webmcp',
    details: 'No modelContext.registerTool usage found in HTML or same-origin scripts.',
    explanation,
    recommendation:
      'Add registerTool only if the page should expose interactive browser tools. A high llms.txt score does not replace this API.',
  };
}

export function checkWebMcpSchema(html: string, extraTools: RuntimeTool[] = []): CheckResult {
  const tools = [...toolsFromDeclarative(findDeclarativeForms(html)), ...extraTools];
  const explanation = 'Each WebMCP tool needs a stable name, a useful description, and a valid input schema so agents can call it without guessing.';
  if (tools.length === 0) {
    return {
      id: 'webmcp-schema',
      name: 'WebMCP tool schemas',
      description: 'Validates discovered WebMCP tool names, descriptions, and input schemas.',
      status: 'warn',
      score: 3,
      pillar: 'webmcp',
      details: 'No WebMCP tools discovered to validate.',
      explanation,
      recommendation: 'After adding declarative forms or registerTool calls, re-scan so schemas can be checked.',
    };
  }
  const issues = tools.flatMap((tool, i) => {
    const defIssues = validateToolDefinition(
      { name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema, annotations: tool.annotations },
      `tools[${i}]`,
    );
    if (tool.inputSchema) defIssues.push(...validateJsonSchemaObject(tool.inputSchema, `tools[${i}].inputSchema`));
    return defIssues;
  });
  if (issues.length === 0) {
    return {
      id: 'webmcp-schema',
      name: 'WebMCP tool schemas',
      description: 'Validates discovered WebMCP tool names, descriptions, and input schemas.',
      status: 'pass',
      score: 10,
      pillar: 'webmcp',
      details: `${tools.length} tool schema(s) look valid.`,
      explanation,
      recommendation: 'Keep schemas aligned with the real form fields or execute() arguments.',
    };
  }
  return {
    id: 'webmcp-schema',
    name: 'WebMCP tool schemas',
    description: 'Validates discovered WebMCP tool names, descriptions, and input schemas.',
    status: issues.length > 2 ? 'fail' : 'warn',
    score: issues.length > 2 ? 2 : 6,
    pillar: 'webmcp',
    details: issues
      .slice(0, 6)
      .map((i) => `${i.path}: ${i.message}`)
      .join(' '),
    explanation,
    recommendation: 'Fix missing names/descriptions and make inputSchema a JSON Schema object with typed properties.',
  };
}

export async function checkWebMcpManifest(
  baseUrl: string,
  fetchImpl: (url: string) => Promise<{ ok: boolean; text: () => Promise<string> }>,
): Promise<CheckResult> {
  const explanation =
    '/.well-known/webmcp.json is an optional discovery document for site tools and intents. It does not replace document.modelContext in the browser.';
  try {
    const res = await fetchImpl(new URL('/.well-known/webmcp.json', baseUrl).toString());
    if (!res.ok) {
      return {
        id: 'webmcp-manifest',
        name: 'WebMCP discovery manifest',
        description: 'Checks /.well-known/webmcp.json.',
        status: 'warn',
        score: 3,
        pillar: 'webmcp',
        details: '/.well-known/webmcp.json was not found.',
        explanation,
        recommendation: 'Optional: publish webmcp.json if you want crawlers to see tool names before executing JavaScript. Browser agents still need forms or registerTool.',
      };
    }
    const raw = await res.text();
    try {
      const parsed = JSON.parse(raw) as { tools?: unknown };
      const toolCount = Array.isArray(parsed.tools) ? parsed.tools.length : 0;
      return {
        id: 'webmcp-manifest',
        name: 'WebMCP discovery manifest',
        description: 'Checks /.well-known/webmcp.json.',
        status: toolCount > 0 ? 'pass' : 'warn',
        score: toolCount > 0 ? 10 : 6,
        pillar: 'webmcp',
        details: toolCount > 0 ? `Found webmcp.json with ${toolCount} tool(s).` : 'Found webmcp.json but no tools array.',
        explanation,
        recommendation: 'Keep listed tools in sync with the live page. Do not list tools the UI cannot perform.',
      };
    } catch {
      return {
        id: 'webmcp-manifest',
        name: 'WebMCP discovery manifest',
        description: 'Checks /.well-known/webmcp.json.',
        status: 'fail',
        score: 0,
        pillar: 'webmcp',
        details: 'webmcp.json is not valid JSON.',
        explanation,
        recommendation: 'Serve valid JSON with site metadata and a tools array.',
      };
    }
  } catch {
    return {
      id: 'webmcp-manifest',
      name: 'WebMCP discovery manifest',
      description: 'Checks /.well-known/webmcp.json.',
      status: 'warn',
      score: 2,
      pillar: 'webmcp',
      details: 'Could not fetch /.well-known/webmcp.json.',
      explanation,
      recommendation: 'If you publish a WebMCP manifest, make it publicly reachable over HTTPS.',
    };
  }
}
