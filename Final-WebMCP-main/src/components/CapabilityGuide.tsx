export function CapabilityGuide() {
  return (
    <section className="max-w-4xl mx-auto mt-8 mb-16 space-y-8 text-left" aria-labelledby="capabilities-heading">
      <div>
        <h2 id="capabilities-heading" className="text-2xl font-bold text-zinc-900 mb-3">
          WebMCP checker, MCP test, and AI SEO are scored separately
        </h2>
        <p className="text-zinc-600 leading-relaxed">
          Use this WebMCP checker to test and validate a site online. WebMCP Scan checks three different jobs. A strong <code className="font-mono text-sm">llms.txt</code> score
          helps AI crawlers read the site. It does not mean Chrome can call page tools. Use the pillar scores to see
          which job is actually done.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h3 className="font-semibold text-zinc-900 mb-2">Browser WebMCP</h3>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Looks for <code className="font-mono">document.modelContext</code> / <code className="font-mono">navigator.modelContext</code>,
            <code className="font-mono"> registerTool</code>, and HTML <code className="font-mono">toolname</code> /
            <code className="font-mono"> tooldescription</code> forms. Live Chromium runtime scans wait for SPA hydration
            and catch JavaScript tool registration that a static fetch would miss.
          </p>
        </article>
        <article className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h3 className="font-semibold text-zinc-900 mb-2">Server-side MCP</h3>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Validates <code className="font-mono">/.well-known/mcp.json</code>, tool schemas, and a declared MCP endpoint.
            The scanner recommends an MCP manifest only when a server or agent workflow can answer tool calls.
          </p>
        </article>
        <article className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h3 className="font-semibold text-zinc-900 mb-2">AI discoverability</h3>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Checks <code className="font-mono">llms.txt</code>, <code className="font-mono">llms-full.txt</code>,
            <code className="font-mono"> robots.txt</code>, JSON-LD, and related crawler metadata so ChatGPT, Claude,
            Perplexity, and Google can find the site.
          </p>
        </article>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 space-y-3">
        <h3 className="font-semibold text-zinc-900">Live runtime, local-only privacy, safety, and CI</h3>
        <ul className="list-disc pl-5 text-sm text-zinc-600 space-y-2">
          <li>Static scans stay fast when Chromium is unavailable. Results always say whether the live runtime pass ran.</li>
          <li>Local-only mode skips Gemini. For proprietary workspaces, run the CLI with <code className="font-mono">--local --path</code> so files never leave the machine.</li>
          <li>Safety auditing flags prompt-injection patterns in tool descriptions and missing <code className="font-mono">readOnlyHint</code>, <code className="font-mono">destructiveHint</code>, or <code className="font-mono">consequentialHint</code>.</li>
          <li>SMART recommendations are checked against local JSON Schema validators before they are shown.</li>
          <li>The same engine ships as a Windows/macOS desktop app, a Linux/macOS/Windows CLI, and a GitHub Action that can fail a pull request on score or SARIF findings.</li>
        </ul>
      </div>
    </section>
  );
}
