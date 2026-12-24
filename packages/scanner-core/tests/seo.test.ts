import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '../../..');

describe('SEO metadata', () => {
  it('exposes SoftwareApplication, FAQ answers, and crawl files without hidden cloaking', () => {
    const html = fs.readFileSync(path.join(root, 'Final-WebMCP-main/index.html'), 'utf8');
    assert.match(html, /SoftwareApplication/);
    assert.match(html, /FAQPage/);
    assert.match(html, /live Chromium|Chromium runtime|headless Chromium/i);
    assert.match(html, /readOnlyHint/);
    assert.doesNotMatch(html, /left:\s*-10000px/);
    const llms = fs.readFileSync(path.join(root, 'Final-WebMCP-main/public/llms.txt'), 'utf8');
    assert.match(llms, /Browser WebMCP/);
    assert.match(llms, /Server-side MCP/);
    const sitemap = fs.readFileSync(path.join(root, 'Final-WebMCP-main/public/sitemap.xml'), 'utf8');
    assert.match(sitemap, /llms-full\.txt/);
    const robots = fs.readFileSync(path.join(root, 'Final-WebMCP-main/public/robots.txt'), 'utf8');
    assert.match(robots, /Sitemap:/);
  });
});
