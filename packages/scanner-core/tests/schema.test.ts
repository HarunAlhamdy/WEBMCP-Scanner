import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateJsonLd, validateLlmsTxt, validateMcpManifest, validateToolDefinition } from '../src/schema';
import { validateSmartRecommendations } from '../src/smart-validate';

describe('schema validators', () => {
  it('accepts a standard MCP tool and rejects missing names', () => {
    assert.equal(
      validateMcpManifest({
        tools: [{ name: 'scan', description: 'Scan a URL for readiness', inputSchema: { type: 'object', properties: { url: { type: 'string' } } } }],
      }).length,
      0,
    );
    assert.ok(validateToolDefinition({ description: 'no name here' }).length > 0);
  });

  it('requires JSON-LD context and type', () => {
    assert.ok(validateJsonLd({ name: 'x' }).length > 0);
    assert.equal(validateJsonLd({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'x' }).length, 0);
  });

  it('requires llms.txt to look like a markdown briefing', () => {
    assert.ok(validateLlmsTxt('too short').length > 0);
    assert.equal(validateLlmsTxt('# Example\n\n> Site summary for agents with enough detail to be useful.').length, 0);
  });

  it('rewrites SMART mcp.json advice when no MCP server exists', () => {
    const [rec] = validateSmartRecommendations(
      [
        {
          checkId: 'mcp-manifest',
          section: 'head',
          issue: 'missing manifest',
          suggestedFix: '{ "webmcpVersion": "9", "tools": [] }',
          priority: 'high',
        },
      ],
      { checks: [], mcpServerHint: false, webmcpToolsFound: false, scope: 'all' },
    );
    assert.equal(rec.validated, false);
    assert.match(rec.suggestedFix, /MCP server/);
    assert.ok(rec.validationNotes?.some((n) => /non-standard|MCP server/i.test(n)));
  });
});
