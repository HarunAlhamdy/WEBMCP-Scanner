import { loadHtml } from './html';
import { validateMcpManifest } from './schema';
import type { CheckResult, FetchLike } from './types';

export interface McpDiscovery {
  found: boolean;
  source?: string;
  raw?: string;
  parsed?: unknown;
  endpoint?: string;
}

function endpointFromManifest(parsed: unknown): string | undefined {
  if (!parsed || typeof parsed !== 'object') return undefined;
  const obj = parsed as Record<string, unknown>;
  for (const key of ['endpoint', 'url', 'sse', 'transport', 'mcpEndpoint']) {
    const value = obj[key];
    if (typeof value === 'string' && /^https?:\/\//i.test(value)) return value;
  }
  if (obj.transport && typeof obj.transport === 'object') {
    const transport = obj.transport as Record<string, unknown>;
    if (typeof transport.url === 'string') return transport.url;
  }
  return undefined;
}

export async function discoverMcp(
  baseUrl: string,
  html: string,
  fetchImpl: FetchLike,
  authToken?: string,
): Promise<McpDiscovery> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = authToken;
  const $ = loadHtml(html);
  const link = $('link[rel="mcp"], link[rel="model-context-protocol"]').attr('href');
  const candidates = [
    link ? new URL(link, baseUrl).toString() : null,
    new URL('/.well-known/mcp.json', baseUrl).toString(),
    new URL('/.well-known/mcp', baseUrl).toString(),
  ].filter((v): v is string => !!v);

  for (const candidate of candidates) {
    try {
      const res = await fetchImpl(candidate, { headers });
      if (!res.ok) continue;
      const raw = await res.text();
      try {
        const parsed = JSON.parse(raw);
        return { found: true, source: candidate, raw, parsed, endpoint: endpointFromManifest(parsed) };
      } catch {
        return { found: true, source: candidate, raw };
      }
    } catch {
      /* try next */
    }
  }
  return { found: false };
}

export function checkMcpManifestPresence(discovery: McpDiscovery): CheckResult {
  const explanation =
    'Server-side MCP is a hosted Model Context Protocol server. /.well-known/mcp.json (or link rel="mcp") advertises that server. It is not the browser WebMCP API.';
  if (discovery.found && discovery.parsed) {
    return {
      id: 'mcp-manifest',
      name: 'Server-side MCP manifest',
      description: 'Checks for a server-side MCP discovery document.',
      status: 'pass',
      score: 15,
      pillar: 'mcp',
      details: `Found MCP manifest at ${discovery.source}.`,
      explanation,
      recommendation: 'Keep the manifest aligned with the live MCP server tools. Browser WebMCP still needs page tools if agents act in Chrome.',
    };
  }
  if (discovery.found) {
    return {
      id: 'mcp-manifest',
      name: 'Server-side MCP manifest',
      description: 'Checks for a server-side MCP discovery document.',
      status: 'warn',
      score: 6,
      pillar: 'mcp',
      details: `Found ${discovery.source} but it is not valid JSON.`,
      explanation,
      recommendation: 'Serve valid JSON describing the MCP server and its tools.',
    };
  }
  return {
    id: 'mcp-manifest',
    name: 'Server-side MCP manifest',
    description: 'Checks for a server-side MCP discovery document.',
    status: 'fail',
    score: 0,
    pillar: 'mcp',
    details: 'No /.well-known/mcp.json or link rel="mcp" found.',
    explanation,
    recommendation:
      'Publish /.well-known/mcp.json only if you operate an MCP server or agent workflow that can answer tool calls. A static file with no server behind it will not make tools callable.',
  };
}

export function checkMcpSchema(discovery: McpDiscovery): CheckResult {
  const explanation = 'An MCP manifest should name real tools and give each tool a description and input schema.';
  if (!discovery.found) {
    return {
      id: 'mcp-schema',
      name: 'MCP tool schema',
      description: 'Validates MCP manifest tool definitions.',
      status: 'warn',
      score: 0,
      pillar: 'mcp',
      details: 'No MCP manifest to validate.',
      explanation,
      recommendation: 'Skip this until an MCP server exists. Do not add a placeholder mcp.json just to raise a score.',
    };
  }
  if (!discovery.parsed) {
    return {
      id: 'mcp-schema',
      name: 'MCP tool schema',
      description: 'Validates MCP manifest tool definitions.',
      status: 'fail',
      score: 0,
      pillar: 'mcp',
      details: 'MCP manifest is not valid JSON.',
      explanation,
      recommendation: 'Fix JSON syntax, then list tools with name, description, and inputSchema.',
    };
  }
  const issues = validateMcpManifest(discovery.parsed);
  if (issues.length === 0) {
    return {
      id: 'mcp-schema',
      name: 'MCP tool schema',
      description: 'Validates MCP manifest tool definitions.',
      status: 'pass',
      score: 10,
      pillar: 'mcp',
      details: 'MCP tool definitions passed local schema checks.',
      explanation,
      recommendation: 'Re-validate after adding or renaming tools.',
    };
  }
  return {
    id: 'mcp-schema',
    name: 'MCP tool schema',
    description: 'Validates MCP manifest tool definitions.',
    status: 'fail',
    score: 2,
    pillar: 'mcp',
    details: issues
      .slice(0, 6)
      .map((i) => `${i.path}: ${i.message}`)
      .join(' '),
    explanation,
    recommendation: 'Give every tool a name, description, and object inputSchema. Remove invented properties that MCP clients will ignore.',
  };
}

export async function checkMcpEndpoint(discovery: McpDiscovery, fetchImpl: FetchLike): Promise<CheckResult> {
  const explanation =
    'If the manifest advertises an MCP HTTP/SSE endpoint, that URL should be reachable. Discovery files without a live server cannot execute tools.';
  if (!discovery.endpoint) {
    return {
      id: 'mcp-endpoint',
      name: 'MCP endpoint',
      description: 'Checks a declared MCP transport URL when present.',
      status: discovery.found ? 'warn' : 'warn',
      score: discovery.found ? 4 : 0,
      pillar: 'mcp',
      details: discovery.found
        ? 'Manifest found, but no HTTP(S) endpoint/transport URL was declared.'
        : 'No MCP endpoint to check.',
      explanation,
      recommendation: discovery.found
        ? 'If a server exists, declare its HTTPS endpoint in the manifest. If no server exists, do not treat the manifest as callable MCP.'
        : 'Add an endpoint only after an MCP server is deployed.',
    };
  }
  try {
    const res = await fetchImpl(discovery.endpoint, { method: 'GET' });
    const reachable = res.ok || res.status === 405 || res.status === 401 || res.status === 400;
    return {
      id: 'mcp-endpoint',
      name: 'MCP endpoint',
      description: 'Checks a declared MCP transport URL when present.',
      status: reachable ? 'pass' : 'fail',
      score: reachable ? 10 : 0,
      pillar: 'mcp',
      details: `Endpoint ${discovery.endpoint} returned HTTP ${res.status}.`,
      explanation,
      recommendation: reachable
        ? 'Keep the endpoint authenticated as needed and matching the tools in the manifest.'
        : 'Fix the MCP server URL or remove a stale endpoint from the manifest.',
    };
  } catch {
    return {
      id: 'mcp-endpoint',
      name: 'MCP endpoint',
      description: 'Checks a declared MCP transport URL when present.',
      status: 'fail',
      score: 0,
      pillar: 'mcp',
      details: `Could not reach MCP endpoint ${discovery.endpoint}.`,
      explanation,
      recommendation: 'Make the MCP server publicly reachable or correct the URL in the manifest.',
    };
  }
}
