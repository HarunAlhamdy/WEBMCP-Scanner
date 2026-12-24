#!/usr/bin/env node
import * as fs from 'fs';
import { analyzeExtensions, mergePillarsWithLegacy } from './analyze';
import { scanLocalWorkspace } from './local';
import { pillarHeadline, scopedScore } from './pillars';
import type { CheckResult, ScanScope } from './types';

interface CliOptions {
  url?: string;
  path?: string;
  scope: ScanScope;
  runtime: boolean;
  localOnly: boolean;
  format: 'json' | 'sarif' | 'text';
  failUnder?: number;
  out?: string;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    scope: 'all',
    runtime: false,
    localOnly: false,
    format: 'text',
  };
  const args = [...argv];
  if (args[0] === 'scan') args.shift();
  while (args.length) {
    const token = args.shift() as string;
    if (token === '--scope') opts.scope = (args.shift() as ScanScope) || 'all';
    else if (token === '--runtime') opts.runtime = true;
    else if (token === '--no-runtime') opts.runtime = false;
    else if (token === '--local' || token === '--local-only') opts.localOnly = true;
    else if (token === '--format') opts.format = (args.shift() as CliOptions['format']) || 'text';
    else if (token === '--fail-under') opts.failUnder = Number(args.shift());
    else if (token === '--out') opts.out = args.shift();
    else if (token === '--path') opts.path = args.shift();
    else if (token === '--url') opts.url = args.shift();
    else if (token === '--help' || token === '-h') {
      printHelp();
      process.exit(0);
    } else if (!token.startsWith('-') && !opts.url && !opts.path) {
      if (token.startsWith('http')) opts.url = token;
      else opts.path = token;
    }
  }
  return opts;
}

function printHelp() {
  process.stdout.write(`WebMCP Scanner CLI

Usage:
  webmcp-scanner scan <url> [--scope all|webmcp|mcp|ai-seo] [--runtime] [--format json|sarif|text] [--fail-under 70]
  webmcp-scanner scan --path ./workspace --local --format json

Exit codes:
  0  scan completed and score meets --fail-under (if set)
  1  scan completed but score is below --fail-under
  2  usage or runtime error
`);
}

function toSarif(url: string, checks: CheckResult[]) {
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: { driver: { name: 'WebMCP Scanner', informationUri: 'https://webmcpscan.com' } },
        results: checks
          .filter((c) => c.status !== 'pass')
          .map((c) => ({
            ruleId: c.id,
            level: c.status === 'fail' ? 'error' : 'warning',
            message: { text: `${c.name}: ${c.details || c.recommendation || c.status}` },
            locations: [{ physicalLocation: { artifactLocation: { uri: url } } }],
          })),
      },
    ],
  };
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': 'WebMCP-Scanner-CLI/2.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.url && !opts.path) {
    printHelp();
    process.exit(2);
  }

  try {
    let payload: Record<string, unknown>;
    if (opts.path) {
      const local = await scanLocalWorkspace(opts.path);
      const totalScore = scopedScore(local.pillars, opts.scope, local.pillars.aiSeo.score);
      payload = {
        url: opts.path,
        localOnly: true,
        runtime: local.runtime,
        pillars: local.pillars,
        safety: local.safety,
        checks: local.checks,
        totalScore,
        summary: pillarHeadline(local.pillars),
      };
    } else {
      const url = opts.url as string;
      const html = await fetchHtml(url);
      const extra = await analyzeExtensions({
        url,
        html,
        scope: opts.scope,
        runtime: opts.runtime,
        localOnly: opts.localOnly,
      });
      const merged = mergePillarsWithLegacy([], extra);
      const totalScore = scopedScore(merged.pillars, opts.scope, 0);
      payload = {
        url,
        localOnly: opts.localOnly,
        runtime: merged.runtime,
        pillars: merged.pillars,
        safety: merged.safety,
        checks: merged.checks,
        totalScore,
        summary: pillarHeadline(merged.pillars),
      };
    }

    const text =
      opts.format === 'json'
        ? JSON.stringify(payload, null, 2)
        : opts.format === 'sarif'
          ? JSON.stringify(toSarif(String(payload.url), payload.checks as CheckResult[]), null, 2)
          : `${payload.summary}\nRuntime: ${(payload.runtime as { ran: boolean; reason: string }).ran ? 'ran' : 'skipped'} — ${(payload.runtime as { reason: string }).reason}\nScore: ${payload.totalScore}\n`;

    if (opts.out) fs.writeFileSync(opts.out, text);
    else process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);

    if (typeof opts.failUnder === 'number' && Number(payload.totalScore) < opts.failUnder) {
      process.exit(1);
    }
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(2);
  }
}

void main();
