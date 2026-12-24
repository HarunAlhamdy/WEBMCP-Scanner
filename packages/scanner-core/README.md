# WebMCP Scanner core

Shared scanner used by the web API, local server, CLI, and GitHub Action.

## Pillars

1. **Browser WebMCP** — `document.modelContext` / `navigator.modelContext`, `registerTool`, `toolname` / `tooldescription`
2. **Server-side MCP** — `/.well-known/mcp.json`, tool schemas, optional endpoint
3. **AI SEO** — `llms.txt`, `llms-full.txt`, `robots.txt`, JSON-LD

A high AI SEO score does not mean Chrome can call page tools.

## CLI

```bash
npm install
npm run build
npx playwright install chromium
node dist/cli.js scan https://example.com --runtime --scope all --format json --fail-under 60
node dist/cli.js scan --path . --local --format json
```

`--local` keeps the scan on disk and never calls Gemini or other AI APIs.
