/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';

type CheckRow = {
  id: string;
  name: string;
  status: 'pass' | 'fail' | 'warn';
  score: number;
  details?: string;
  recommendation?: string;
};

type Rec = {
  checkId: string;
  section: string;
  issue: string;
  suggestedFix: string;
  priority: 'high' | 'medium' | 'low';
};

type DebugInfo = {
  backend: 'local' | 'google';
  model?: string;
  rawText?: string;
  durationMs?: number;
  ollamaConfigured: boolean;
  notes: { id: string; note: string }[];
  billed: boolean;
};

type AdminResult = {
  url: string;
  totalScore: number;
  summary: string;
  checks: CheckRow[];
  smartRecommendations: Rec[];
  smartMeta: { status: string; detail?: string; durationMs?: number };
  debug: DebugInfo;
};

const KEY_STORAGE = 'webmcp-admin-key';

export function AdminSmartPage() {
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem(KEY_STORAGE) || '');
  const [url, setUrl] = useState('https://example.com');
  const [busy, setBusy] = useState<'local' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AdminResult | null>(null);

  const run = async (backend: 'local' | 'google') => {
    setBusy(backend);
    setError(null);
    sessionStorage.setItem(KEY_STORAGE, adminKey);
    const target = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    try {
      const res = await fetch('/api/admin/smart-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
        body: JSON.stringify({ url: target, backend }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(typeof data.error === 'string' ? data.error : `HTTP ${res.status}`);
        return;
      }
      setResult(data as AdminResult);
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-16">
      <h1 className="text-2xl font-bold text-zinc-900 mb-2">SMART admin test</h1>
      <p className="text-sm text-zinc-600 mb-6">
        This page is not in the nav. Local uses the MSI model and does not call Google. Google uses the live SMART path and can bill Vertex.
      </p>
      <label className="block text-xs font-medium text-zinc-500 mb-1">Admin key</label>
      <input
        type="password"
        value={adminKey}
        onChange={(e) => setAdminKey(e.target.value)}
        className="w-full mb-3 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        autoComplete="off"
      />
      <label className="block text-xs font-medium text-zinc-500 mb-1">URL</label>
      <input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="w-full mb-4 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          type="button"
          disabled={busy !== null || !adminKey}
          onClick={() => run('local')}
          className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-sm font-medium disabled:opacity-50"
        >
          {busy === 'local' ? 'Running local…' : 'Run local Qwen (free)'}
        </button>
        <button
          type="button"
          disabled={busy !== null || !adminKey}
          onClick={() => run('google')}
          className="px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm font-medium disabled:opacity-50"
        >
          {busy === 'google' ? 'Running Google…' : 'Run Google SMART (bills Vertex)'}
        </button>
      </div>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {result && (
        <div className="space-y-6">
          <section className="rounded-xl border border-zinc-200 p-4">
            <h2 className="font-semibold text-zinc-900">{result.summary}</h2>
            <p className="text-sm text-zinc-600 mt-1">
              Score {result.totalScore} · {result.smartMeta.status}
              {typeof result.smartMeta.durationMs === 'number' ? ` · ${result.smartMeta.durationMs} ms` : ''}
              {result.debug.model ? ` · ${result.debug.model}` : ''}
            </p>
            {result.smartMeta.detail && (
              <p className="mt-2 text-xs font-mono text-zinc-600 whitespace-pre-wrap break-all">{result.smartMeta.detail}</p>
            )}
            <p className="mt-2 text-xs text-zinc-500">
              {result.debug.billed ? 'This run called Google.' : 'This run did not call Google.'}
              {result.debug.ollamaConfigured ? ' Local model URL is set.' : ' Local model URL is not set.'}
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-zinc-900 mb-2">AI fixes</h2>
            {result.smartRecommendations.length === 0 ? (
              <p className="text-sm text-zinc-500">None parsed.</p>
            ) : (
              <ul className="space-y-3">
                {result.smartRecommendations.map((rec, i) => (
                  <li key={i} className="rounded-lg border border-zinc-200 p-3 text-sm">
                    <p className="font-medium text-zinc-900">{rec.checkId} · {rec.section} · {rec.priority}</p>
                    <p className="text-zinc-600 mt-1">{rec.issue}</p>
                    <pre className="mt-2 whitespace-pre-wrap text-xs bg-zinc-50 p-2 rounded">{rec.suggestedFix}</pre>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="font-semibold text-zinc-900 mb-2">Checks</h2>
            <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
              {result.checks.map((c) => (
                <li key={c.id} className="px-3 py-2 text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-zinc-500"> · {c.status} · {c.score}</span>
                  {c.details && <p className="text-xs text-zinc-600 mt-1">{c.details}</p>}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-semibold text-zinc-900 mb-2">Notes sent to the local model</h2>
            {result.debug.notes.length === 0 ? (
              <p className="text-sm text-zinc-500">No failing checks, so no notes.</p>
            ) : (
              <ul className="space-y-2">
                {result.debug.notes.map((n) => (
                  <li key={n.id} className="text-sm">
                    <span className="font-mono text-xs text-zinc-500">{n.id}</span>
                    <p className="text-zinc-700">{n.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="font-semibold text-zinc-900 mb-2">Raw model text</h2>
            <pre className="text-xs whitespace-pre-wrap break-all bg-zinc-900 text-zinc-100 p-3 rounded-lg max-h-80 overflow-auto">
              {result.debug.rawText || '(none)'}
            </pre>
          </section>
        </div>
      )}
    </div>
  );
}
