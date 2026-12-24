import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import { checkDeclarative, checkImperative, findDeclarativeForms, inspectImperativeSource } from '../src/webmcp';
import { scorePillars } from '../src/pillars';
import { checkMcpManifestPresence, checkMcpSchema } from '../src/mcp';

const fixture = fs.readFileSync(path.join(__dirname, '../fixtures/webmcp-page.html'), 'utf8');

describe('WebMCP vs MCP vs AI SEO separation', () => {
  it('detects declarative toolname forms', () => {
    const forms = findDeclarativeForms(fixture);
    assert.equal(forms.length, 1);
    assert.equal(forms[0].name, 'searchProducts');
    assert.equal(checkDeclarative(fixture).status, 'pass');
  });

  it('detects imperative registerTool in page scripts', () => {
    const found = inspectImperativeSource([fixture]);
    assert.ok(found.registerCalls >= 1);
    assert.equal(checkImperative(fixture, []).status, 'pass');
  });

  it('does not treat a missing MCP manifest as a WebMCP pass', () => {
    const mcp = checkMcpManifestPresence({ found: false });
    const webmcp = checkDeclarative(fixture);
    assert.equal(mcp.pillar, 'mcp');
    assert.equal(webmcp.pillar, 'webmcp');
    assert.equal(mcp.status, 'fail');
    assert.equal(webmcp.status, 'pass');
  });

  it('scores three pillars independently so AI SEO cannot hide a WebMCP miss', () => {
    const pillars = scorePillars([
      { id: 'webmcp-declarative', name: 'd', description: '', status: 'fail', score: 0 },
      { id: 'webmcp-imperative', name: 'i', description: '', status: 'fail', score: 0 },
      { id: 'webmcp-schema', name: 's', description: '', status: 'fail', score: 0 },
      { id: 'webmcp-runtime', name: 'r', description: '', status: 'warn', score: 3 },
      { id: 'webmcp-manifest', name: 'm', description: '', status: 'warn', score: 3 },
      { id: 'mcp-manifest', name: 'mm', description: '', status: 'fail', score: 0 },
      { id: 'mcp-schema', name: 'ms', description: '', status: 'warn', score: 0 },
      { id: 'mcp-endpoint', name: 'me', description: '', status: 'warn', score: 0 },
      { id: 'llms-txt', name: 'l', description: '', status: 'pass', score: 10 },
      { id: 'llms-full', name: 'lf', description: '', status: 'pass', score: 10 },
      { id: 'robots', name: 'rbt', description: '', status: 'pass', score: 5 },
      { id: 'structured-data', name: 'sd', description: '', status: 'pass', score: 10 },
      { id: 'ai-seo', name: 'as', description: '', status: 'pass', score: 4 },
      { id: 'meta-tags', name: 'mt', description: '', status: 'pass', score: 3 },
    ]);
    assert.ok(pillars.aiSeo.score >= 80);
    assert.ok(pillars.webmcp.score < 50);
    assert.ok(pillars.mcp.score < 50);
  });

  it('validates MCP tool schema separately from WebMCP forms', () => {
    const bad = checkMcpSchema({
      found: true,
      parsed: { tools: [{ title: 'nope' }] },
    });
    assert.equal(bad.status, 'fail');
  });
});
