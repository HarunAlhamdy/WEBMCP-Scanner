import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

describe('CLI exit codes and local workspace scan', () => {
  it('scans a local workspace without network AI and returns JSON pillars', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmcp-cli-'));
    fs.writeFileSync(path.join(dir, 'index.html'), fs.readFileSync(path.join(__dirname, '../fixtures/webmcp-page.html')));
    fs.writeFileSync(path.join(dir, 'llms.txt'), '# Fixture\n\n> Local workspace fixture for the scanner CLI tests.\n');
    fs.writeFileSync(path.join(dir, 'robots.txt'), 'User-agent: *\nAllow: /\n');
    const cli = path.join(__dirname, '../src/cli.ts');
    const tsx = path.join(__dirname, '../node_modules/.bin/tsx');
    const result = spawnSync(tsx, [cli, 'scan', '--path', dir, '--local', '--format', 'json'], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.localOnly, true);
    assert.ok(payload.pillars.webmcp);
    assert.ok(payload.pillars.mcp);
    assert.ok(payload.pillars.aiSeo);
    assert.equal(payload.runtime.ran, false);
  });

  it('exits 1 when --fail-under is not met', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmcp-cli-fail-'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<html><body><p>empty</p></body></html>');
    const cli = path.join(__dirname, '../src/cli.ts');
    const tsx = path.join(__dirname, '../node_modules/.bin/tsx');
    const result = spawnSync(tsx, [cli, 'scan', '--path', dir, '--local', '--format', 'json', '--fail-under', '95'], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
  });
});
