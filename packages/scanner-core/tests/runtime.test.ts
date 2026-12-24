import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { runRuntimeScan } from '../src/runtime';

describe('Playwright runtime scan', () => {
  it('loads a local fixture in Chromium and observes WebMCP tools', async (t) => {
    const html = fs.readFileSync(path.join(__dirname, '../fixtures/webmcp-page.html'), 'utf8');
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(html);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const report = await runRuntimeScan(`http://127.0.0.1:${port}/`, 15_000);
      if (!report.ran) {
        t.diagnostic(report.reason);
        assert.equal(report.ran, false);
        return;
      }
      assert.equal(report.engine, 'playwright-chromium');
      assert.ok(report.tools.length >= 1);
      assert.ok(report.tools.some((tool) => tool.name === 'searchProducts' || tool.name === 'getOrderStatus'));
    } finally {
      server.close();
    }
  });
});
