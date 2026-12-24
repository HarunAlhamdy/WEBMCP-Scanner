import type { RuntimeReport, RuntimeTool } from './types';

const SKIPPED: RuntimeReport = {
  ran: false,
  engine: 'none',
  reason: 'Live Chromium runtime was not requested or is unavailable. Static HTML/JS inspection still ran.',
  tools: [],
  consoleErrors: [],
  pageErrors: [],
  declarativeForms: 0,
};

function chromeExecutable(): string | undefined {
  return process.env.CHROME_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
}

export async function runRuntimeScan(url: string, timeoutMs = 20_000): Promise<RuntimeReport> {
  const started = Date.now();
  let playwright: typeof import('playwright') | null = null;
  try {
    playwright = await import('playwright');
  } catch {
    return {
      ...SKIPPED,
      reason: 'Playwright is not installed. Static scanning still ran. Install playwright and Chromium for live runtime checks.',
    };
  }

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let browser: import('playwright').Browser | null = null;
  try {
    const launchOptions: import('playwright').LaunchOptions = {
      headless: true,
      args: ['--disable-dev-shm-usage', '--no-sandbox'],
    };
    const executablePath = chromeExecutable();
    if (executablePath) launchOptions.executablePath = executablePath;
    else launchOptions.channel = process.env.PLAYWRIGHT_CHANNEL || undefined;

    try {
      browser = await playwright.chromium.launch(launchOptions);
    } catch {
      browser = await playwright.chromium.launch({
        headless: true,
        executablePath: executablePath || '/usr/local/bin/google-chrome',
        args: ['--disable-dev-shm-usage', '--no-sandbox'],
      });
    }

    const page = await browser.newPage();
    page.setDefaultTimeout(timeoutMs);
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
    });
    page.on('pageerror', (err) => pageErrors.push(String(err.message || err).slice(0, 300)));

    await page.addInitScript(() => {
      const registered: unknown[] = [];
      const wrap = (ctx: Record<string, unknown> | undefined) => {
        if (!ctx || typeof ctx !== 'object') return ctx;
        const original = ctx.registerTool;
        ctx.registerTool = function registerTool(tool: unknown, options?: unknown) {
          registered.push(tool);
          if (typeof original === 'function') {
            return (original as (t: unknown, o?: unknown) => unknown).call(this, tool, options);
          }
          return Promise.resolve();
        };
        return ctx;
      };
      const g = globalThis as unknown as {
        document: { modelContext?: Record<string, unknown> };
        navigator: { modelContext?: Record<string, unknown> };
        __webmcpRegistered?: unknown[];
      };
      g.__webmcpRegistered = registered;
      if (!g.document.modelContext) {
        g.document.modelContext = { registerTool: (tool: unknown) => { registered.push(tool); return Promise.resolve(); }, getTools: async () => registered };
      } else {
        wrap(g.document.modelContext);
      }
      if (!g.navigator.modelContext) {
        g.navigator.modelContext = g.document.modelContext;
      } else {
        wrap(g.navigator.modelContext);
      }
    });

    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    try {
      await page.waitForLoadState('networkidle', { timeout: Math.min(8000, timeoutMs) });
    } catch {
      /* SPA may keep connections open */
    }
    await new Promise((r) => setTimeout(r, 1200));

    const snapshot = await page.evaluate(() => {
      const g = globalThis as unknown as {
        __webmcpRegistered?: Array<Record<string, unknown>>;
        document: Document & { modelContext?: { getTools?: () => Promise<unknown[]> } };
      };
      const forms = Array.from(document.querySelectorAll('form[toolname], form[toolName]')).map((form) => ({
        name: form.getAttribute('toolname') || form.getAttribute('toolName') || '',
        description: form.getAttribute('tooldescription') || form.getAttribute('toolDescription') || '',
        source: 'declarative',
      }));
      const registered = (g.__webmcpRegistered || []).map((tool) => ({
        name: String(tool.name || ''),
        description: typeof tool.description === 'string' ? tool.description : '',
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
        source: 'imperative',
      }));
      return {
        forms,
        registered,
        title: document.title,
        ready: document.readyState,
        httpOk: true,
      };
    });

    let nativeTools: RuntimeTool[] = [];
    try {
      nativeTools = (await page.evaluate(async () => {
        const doc = document as Document & { modelContext?: { getTools?: () => Promise<Array<Record<string, unknown>>> } };
        const nav = navigator as Navigator & { modelContext?: { getTools?: () => Promise<Array<Record<string, unknown>>> } };
        const ctx = doc.modelContext || nav.modelContext;
        if (!ctx?.getTools) return [];
        const tools = await ctx.getTools();
        return (tools || []).map((tool) => ({
          name: String(tool.name || ''),
          description: typeof tool.description === 'string' ? tool.description : '',
          inputSchema: tool.inputSchema,
          annotations: tool.annotations as Record<string, unknown> | undefined,
          source: 'imperative' as const,
        }));
      })) as RuntimeTool[];
    } catch {
      nativeTools = [];
    }

    const tools: RuntimeTool[] = [];
    const seen = new Set<string>();
    for (const tool of [...snapshot.registered, ...nativeTools, ...snapshot.forms] as RuntimeTool[]) {
      const key = `${tool.source}:${tool.name}`;
      if (!tool.name || seen.has(key)) continue;
      seen.add(key);
      tools.push(tool);
    }

    return {
      ran: true,
      engine: 'playwright-chromium',
      reason: response?.ok()
        ? 'Loaded the page in headless Chromium, waited for hydration, and inspected live WebMCP registrations.'
        : `Chromium loaded the URL with HTTP ${response?.status() ?? 'unknown'}.`,
      durationMs: Date.now() - started,
      hydrated: snapshot.ready === 'complete' || snapshot.ready === 'interactive',
      tools,
      consoleErrors: consoleErrors.slice(0, 10),
      pageErrors: pageErrors.slice(0, 10),
      declarativeForms: snapshot.forms.length,
    };
  } catch (e) {
    return {
      ran: false,
      engine: 'playwright-chromium',
      reason: `Live Chromium scan failed: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
      durationMs: Date.now() - started,
      tools: [],
      consoleErrors,
      pageErrors,
      declarativeForms: 0,
    };
  } finally {
    if (browser) await browser.close().catch(() => undefined);
  }
}

export function skippedRuntime(reason?: string): RuntimeReport {
  return { ...SKIPPED, reason: reason || SKIPPED.reason };
}

export function runtimeCheck(report: RuntimeReport): {
  id: string;
  name: string;
  description: string;
  status: 'pass' | 'fail' | 'warn';
  score: number;
  details: string;
  explanation: string;
  recommendation: string;
  pillar: 'runtime';
} {
  if (!report.ran) {
    return {
      id: 'webmcp-runtime',
      name: 'Live Chromium runtime',
      description: 'Loads the page in headless Chromium to catch SPA and registerTool behavior.',
      status: 'warn',
      score: 3,
      details: report.reason,
      explanation:
        'Static fetches cannot see tools registered after JavaScript hydration. A live browser pass waits for the page, captures registerTool calls, and records runtime exceptions.',
      recommendation: 'Run the CLI or GitHub Action with Chromium available, or enable runtime on a host that can launch Playwright.',
      pillar: 'runtime',
    };
  }
  const errors = report.consoleErrors.length + report.pageErrors.length;
  if (report.tools.length > 0 && errors === 0) {
    return {
      id: 'webmcp-runtime',
      name: 'Live Chromium runtime',
      description: 'Loads the page in headless Chromium to catch SPA and registerTool behavior.',
      status: 'pass',
      score: 10,
      details: `Runtime found ${report.tools.length} tool(s). Forms after hydration: ${report.declarativeForms}.`,
      explanation: 'The live page registered or exposed WebMCP tools after JavaScript ran.',
      recommendation: 'Keep tool registration deterministic after hydration. Re-scan after SPA route changes.',
      pillar: 'runtime',
    };
  }
  if (errors > 0) {
    return {
      id: 'webmcp-runtime',
      name: 'Live Chromium runtime',
      description: 'Loads the page in headless Chromium to catch SPA and registerTool behavior.',
      status: 'fail',
      score: 2,
      details: `Runtime errors: ${[...report.pageErrors, ...report.consoleErrors].slice(0, 4).join(' | ')}`,
      explanation: 'Runtime exceptions can prevent tools from registering even when source code looks correct.',
      recommendation: 'Fix the JavaScript errors, then re-run the live Chromium scan.',
      pillar: 'runtime',
    };
  }
  return {
    id: 'webmcp-runtime',
    name: 'Live Chromium runtime',
    description: 'Loads the page in headless Chromium to catch SPA and registerTool behavior.',
    status: 'warn',
    score: 4,
    details: 'Chromium loaded the page but found no live WebMCP tools after hydration.',
    explanation: 'The page executed, but no declarative forms or registerTool calls were observed at runtime.',
    recommendation: 'If this is an interactive app, register tools after hydration. Content sites can ignore this check.',
    pillar: 'runtime',
  };
}
