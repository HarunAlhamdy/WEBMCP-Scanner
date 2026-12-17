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
};

type Rec = {
  checkId: string;
  section: string;
  issue: string;
  suggestedFix: string;
  priority: 'high' | 'medium' | 'low';
};

type AdminResult = {
  url: string;
  totalScore: number;
  summary: string;
  checks: CheckRow[];
  smartRecommendations: Rec[];
  smartMeta: { status: string; detail?: string; durationMs?: number };
  debug: {
    backend: 'local' | 'google';
    model?: string;
    rawText?: string;
    ollamaConfigured: boolean;
    billed: boolean;
  };
};

const KEY_STORAGE = 'webmcp-admin-key';

function Pill({ status }: { status: string }) {
  const cls =
    status === 'ok'
      ? 'bg-green-100 text-green-800'
      : status === 'invalid_json' || status === 'gemini_error' || status === 'timeout'
        ? 'bg-red-100 text-red-800'
        : 'bg-amber-100 text-amber-800';
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{status}</span>;
}

function ResultCard({ title, data }: { title: string; data: AdminResult }) {
  const meta = data.smartMeta || { status: '' };
  const debug = data.debug;
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <p className="mt-1 text-4xl font-extrabold tracking-tight text-zinc-900">{data.totalScore}</p>
      <p className="text-sm text-zinc-500">{data.summary}</p>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-zinc-600">
        <Pill status={meta.status} />
        <span>{typeof meta.durationMs === 'number' ? `${meta.durationMs} ms` : ''}</span>
        <span className="font-mono text-xs">{debug.model}</span>
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        {debug.billed ? 'Called Google.' : 'Did not call Google.'}
        {debug.ollamaConfigured ? ' Laptop URL is set.' : ' Laptop URL is not set.'}
      </p>
      <h3 className="mt-4 text-sm font-semibold text-zinc-900">Fixes</h3>
      {data.smartRecommendations.length === 0 ? (
        <p className="text-sm text-zinc-500">No parsed fixes. Open the raw text.</p>
      ) : (
        data.smartRecommendations.map((rec, i) => (
          <div key={i} className="mt-2 rounded-xl border border-purple-100 bg-purple-50/40 p-3 text-sm">
            <p className="font-medium text-zinc-900">{rec.checkId} · {rec.section} · {rec.priority}</p>
            <p className="mt-1 text-zinc-600">{rec.issue}</p>
            <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-zinc-200 bg-white p-2 text-xs">{rec.suggestedFix}</pre>
          </div>
        ))
      )}
      <h3 className="mt-4 text-sm font-semibold text-zinc-900">Checks</h3>
      <ul className="divide-y divide-zinc-100">
        {data.checks.map((c) => (
          <li key={c.id} className="flex justify-between gap-3 py-2 text-sm">
            <span>{c.name}</span>
            <span className={c.status === 'pass' ? 'text-[#307351]' : c.status === 'fail' ? 'text-red-700' : 'text-amber-700'}>
              {c.status} · {c.score}
            </span>
          </li>
        ))}
      </ul>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-zinc-500">Raw model text</summary>
        <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-900 p-3 text-xs text-zinc-100">{debug.rawText || '(none)'}</pre>
      </details>
    </section>
  );
}

export function AdminSmartPage() {
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem(KEY_STORAGE) || '');
  const [url, setUrl] = useState('https://example.com');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<AdminResult | null>(null);
  const [google, setGoogle] = useState<AdminResult | null>(null);

  const run = async (backend: 'local' | 'google') => {
    setError(null);
    sessionStorage.setItem(KEY_STORAGE, adminKey);
    const target = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    const res = await fetch('/api/admin/smart-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify({ url: target, backend }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${res.status}`);
    if (backend === 'local') setLocal(data as AdminResult);
    else setGoogle(data as AdminResult);
  };

  const go = async (mode: 'local' | 'google' | 'both') => {
    setBusy(true);
    setError(null);
    try {
      if (mode !== 'google') await run('local');
      if (mode !== 'local') await run('google');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const columns = [local, google].filter(Boolean).length > 1;

  return (
    <div className="pb-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Compare SMART models</h1>
      <p className="mt-2 mb-5 text-zinc-600">
        Same scan, two answers. Local Qwen is free. Google uses Vertex and can bill. The score comes from the checks, not the model.
      </p>
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <label className="block text-xs font-semibold text-zinc-500">Admin key</label>
        <input type="password" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} autoComplete="off" className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-[#957fef]" />
        <label className="mt-3 block text-xs font-semibold text-zinc-500">Site to scan</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-[#957fef]" />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy || !adminKey} onClick={() => go('both')} className="rounded-full bg-[#957fef] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Compare both</button>
          <button type="button" disabled={busy || !adminKey} onClick={() => go('local')} className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Local Qwen only</button>
          <button type="button" disabled={busy || !adminKey} onClick={() => go('google')} className="rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 disabled:opacity-50">Google only</button>
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <div className={`mt-5 grid gap-4 ${columns ? 'md:grid-cols-2' : ''}`}>
        {local && <ResultCard title="Local Qwen 7B" data={local} />}
        {google && <ResultCard title="Google Vertex" data={google} />}
      </div>
    </div>
  );
}
