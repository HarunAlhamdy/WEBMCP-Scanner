import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2, Shield, Lock, Zap, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const LOAD_BAR_DURATION_MS = 7000; // Target fill time; snaps to 100% when scan completes

/** Timed status lines so SMART (and other modes) feel like real work is happening. */
const STATUS_BY_MODE: Record<'standard' | 'advanced' | 'smart', { atMs: number; text: string }[]> = {
  standard: [
    { atMs: 0, text: 'Fetching your page…' },
    { atMs: 1200, text: 'Checking discovery files and structure…' },
    { atMs: 2800, text: 'Scoring WebMCP readiness…' },
  ],
  advanced: [
    { atMs: 0, text: 'Fetching your site…' },
    { atMs: 1500, text: 'Crawling internal pages…' },
    { atMs: 4000, text: 'Checking links and accessibility…' },
    { atMs: 7000, text: 'Finishing the advanced report…' },
  ],
  smart: [
    { atMs: 0, text: 'Working on it… fetching your site' },
    { atMs: 2000, text: 'Going through pages and discovery files…' },
    { atMs: 6000, text: 'Running readiness checks…' },
    { atMs: 11000, text: 'Asking AI for concrete fix suggestions…' },
    { atMs: 20000, text: 'Still cooking recommendations — almost there…' },
    { atMs: 32000, text: 'Wrapping up your SMART report…' },
  ],
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function statusForElapsed(
  mode: 'standard' | 'advanced' | 'smart',
  elapsedMs: number,
): string {
  const steps = STATUS_BY_MODE[mode];
  let text = steps[0].text;
  for (const step of steps) {
    if (elapsedMs >= step.atMs) text = step.text;
  }
  return text;
}

interface ScannerFormProps {
  onScan: (url: string | string[], options?: { authToken?: string; advanced?: boolean; smart?: boolean; privateScan?: boolean; scope?: 'all' | 'webmcp' | 'mcp' | 'ai-seo'; runtime?: boolean; localOnly?: boolean }) => void;
  isLoading: boolean;
  onDesktopClick?: () => void;
}

type ProtocolChoice = 'https' | 'http' | 'both';

export function ScannerForm({ onScan, isLoading, onDesktopClick }: ScannerFormProps) {
  const [url, setUrl] = useState('');
  const [protocolChoice, setProtocolChoice] = useState<ProtocolChoice>('https');
  const [mode, setMode] = useState<'standard' | 'advanced' | 'smart'>('standard');
  const [authToken, setAuthToken] = useState('');
  const [privateScan, setPrivateScan] = useState(false);
  const [scope, setScope] = useState<'all' | 'webmcp' | 'mcp' | 'ai-seo'>('all');
  const [runtime, setRuntime] = useState(true);
  const [localOnly, setLocalOnly] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStatus, setLoadStatus] = useState('');
  const loadStartRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const statusIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Longer bar for SMART so progress doesn't look stuck while AI runs.
  const barDurationMs = mode === 'smart' ? 40_000 : mode === 'advanced' ? 12_000 : LOAD_BAR_DURATION_MS;

  useEffect(() => {
    if (isLoading) {
      loadStartRef.current = performance.now();
      setLoadStatus(statusForElapsed(mode, 0));
      const tick = (now: number) => {
        const start = loadStartRef.current ?? now;
        const elapsed = now - start;
        const t = Math.min(elapsed / barDurationMs, 1);
        setLoadProgress(easeOutCubic(t) * 95);
        if (t < 1) rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
      statusIntervalRef.current = setInterval(() => {
        const start = loadStartRef.current ?? performance.now();
        setLoadStatus(statusForElapsed(mode, performance.now() - start));
      }, 400);
      return () => {
        cancelAnimationFrame(rafRef.current);
        if (statusIntervalRef.current) clearInterval(statusIntervalRef.current);
      };
    } else {
      if (statusIntervalRef.current) clearInterval(statusIntervalRef.current);
      setLoadProgress(100);
      const t = setTimeout(() => {
        setLoadProgress(0);
        setLoadStatus('');
      }, 400);
      return () => clearTimeout(t);
    }
  }, [isLoading, mode, barDurationMs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    const effectiveSmart = mode === 'smart' && !localOnly;
    const options =
      effectiveSmart
        ? { authToken, advanced: true, smart: true, scanType: 'smart' as const, privateScan: privateScan || localOnly, scope, runtime, localOnly }
        : mode === 'advanced'
          ? { authToken, advanced: true, smart: false, scanType: 'advanced' as const, privateScan: privateScan || localOnly, scope, runtime, localOnly }
          : { authToken, advanced: false, smart: false, scanType: 'regular' as const, privateScan: privateScan || localOnly, scope, runtime, localOnly };

    if (!url.match(/^https?:\/\//i)) {
      if (protocolChoice === 'both') {
        onScan([`https://${url}`, `http://${url}`], options);
      } else {
        onScan(`${protocolChoice}://${url}`, options);
      }
    } else {
      onScan(url, options);
    }
  };

  const featureList = mode === 'smart' ? (
    <>
      <li className="flex items-start gap-2">
        <span className="text-amber-400 mt-0.5">•</span>
        <span><strong>All Advanced:</strong> Deep crawl, broken links, accessibility, AI SEO.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-purple-400 mt-0.5">•</span>
        <span><strong>AI-Powered Recommendations:</strong> Personalized code-level fixes from Gemini.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-zinc-500 mt-0.5">•</span>
        <span className="text-zinc-400 italic">2 SMART scans per day.</span>
      </li>
    </>
  ) : mode === 'advanced' ? (
    <>
      <li className="flex items-start gap-2">
        <span className="text-amber-400 mt-0.5">•</span>
        <span><strong>Deep Site Crawl:</strong> Scans up to 10 internal pages (2 levels deep).</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-amber-400 mt-0.5">•</span>
        <span><strong>Broken Link Check:</strong> Validates internal links across the site.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-amber-400 mt-0.5">•</span>
        <span><strong>Accessibility Audit:</strong> Detailed ARIA, label, and hierarchy checks.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-amber-400 mt-0.5">•</span>
        <span><strong>AI SEO:</strong> Advanced schema and sitemap validation.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-amber-400 mt-0.5">•</span>
        <span><strong>Content Density:</strong> Analyzes text-to-code ratio.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-zinc-500 mt-0.5">•</span>
        <span className="text-zinc-400 italic">Optional: Scan behind login walls with Auth Token.</span>
      </li>
    </>
  ) : (
    <>
      <li className="flex items-start gap-2">
        <span className="text-[#957fef] mt-0.5">•</span>
        <span><strong>Basic Checks:</strong> Robots.txt, LLMs.txt, Manifests.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-[#957fef] mt-0.5">•</span>
        <span><strong>Semantic HTML:</strong> Heading structure, basic landmarks.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-[#957fef] mt-0.5">•</span>
        <span><strong>Meta Tags:</strong> AI-specific meta tags.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-[#957fef] mt-0.5">•</span>
        <span><strong>Performance:</strong> Response time check.</span>
      </li>
      <li className="flex items-start gap-2">
        <span className="text-zinc-400 mt-0.5">•</span>
        <span className="text-zinc-400 italic">Single Page Analysis only.</span>
      </li>
    </>
  );

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col lg:flex-row gap-4 sm:gap-6 items-stretch">
      {/* Main: Form + Features */}
      <div className="flex-1 min-w-0 relative">
        {/* Mode Toggles */}
        <div className="flex justify-center mb-4 sm:mb-8">
          <div className="bg-zinc-100 p-1 rounded-full inline-flex relative flex-wrap justify-center gap-1">
            <button
              onClick={() => setMode('standard')}
              className={clsx(
                "px-4 sm:px-6 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium transition-all relative z-10",
                mode === 'standard' ? "text-zinc-900 shadow-sm bg-white" : "text-zinc-500 hover:text-zinc-700"
              )}
            >
              Standard Scan
            </button>
            <button
              onClick={() => setMode('advanced')}
              className={clsx(
                "px-4 sm:px-6 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium transition-all relative z-10 flex items-center gap-1.5 sm:gap-2",
                mode === 'advanced' ? "text-white shadow-sm bg-zinc-900" : "text-zinc-500 hover:text-zinc-700"
              )}
            >
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 fill-amber-400" />
              Advanced Scan
            </button>
            <button
              onClick={() => setMode('smart')}
              disabled={localOnly}
              className={clsx(
                "px-4 sm:px-6 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium transition-all relative z-10 flex items-center gap-1.5 sm:gap-2",
                mode === 'smart'
                  ? "bg-gradient-to-r from-purple-600 to-amber-500 text-white shadow-[0_0_12px_rgba(147,51,234,0.4)]"
                  : "text-zinc-500 hover:text-zinc-700"
              )}
            >
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 fill-amber-400" />
              SMART Scan
              <span className="bg-amber-400/90 text-zinc-900 text-[10px] px-1.5 py-0.5 rounded font-bold">AI</span>
            </button>
          </div>
        </div>

        {onDesktopClick && (
          <p className="text-center text-xs text-zinc-500 mb-2">
            Advanced & SMART with unlimited scans —{' '}
            <button type="button" onClick={onDesktopClick} className="text-[#957fef] hover:underline font-medium">
              get the desktop app
            </button>
          </p>
        )}

        {/* Features - between toggle and URL input */}
        <div className={clsx(
          "mb-4 rounded-lg border p-3 sm:p-4 shadow-sm",
          mode === 'smart' ? "bg-gradient-to-br from-purple-50 to-amber-50 border-purple-200/60" : mode === 'advanced' ? "bg-zinc-900/5 border-zinc-200" : "bg-zinc-50/80 border-zinc-200"
        )}>
          <h3 className={clsx("font-semibold mb-2 flex items-center gap-2 text-xs sm:text-sm", mode === 'smart' ? "text-purple-800" : mode === 'advanced' ? "text-zinc-800" : "text-zinc-700")}>
            {mode === 'smart' ? <Sparkles className="w-4 h-4 text-purple-600" /> : mode === 'advanced' ? <Zap className="w-4 h-4 text-amber-500 fill-amber-500" /> : <Shield className="w-4 h-4 text-[#957fef]" />}
            {mode === 'smart' ? 'AI-Powered SMART Scan (Premium)' : mode === 'advanced' ? 'Advanced Scan Features (All Standard +)' : 'Standard Scan Features'}
          </h3>
          <ul className="space-y-1.5 text-xs sm:text-sm text-zinc-600 grid grid-cols-1 sm:grid-cols-2 gap-x-4 sm:gap-x-6">
            {featureList}
          </ul>
        </div>

        <form
          onSubmit={handleSubmit}
          className="relative group space-y-4"
          // @ts-ignore - WebMCP declarative attributes for AI agent discovery
          toolname="scan-website"
          tooldescription="Scan a website URL for WebMCP readiness and AI agent compatibility. Enter a URL and submit to receive a structured readiness score."
        >
          {/* Protocol toggle - used when URL has no scheme (above URL input) */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
            <span className="text-xs text-zinc-500 shrink-0">Protocol (when URL has no scheme):</span>
            <div className="flex bg-zinc-100 p-1 rounded-lg inline-flex gap-1" role="group" aria-label="Protocol choice">
              <button
                type="button"
                onClick={() => setProtocolChoice('https')}
                aria-pressed={protocolChoice === 'https'}
                aria-label="Use HTTPS"
                className={clsx(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                  protocolChoice === 'https'
                    ? "bg-white text-[#712f79] shadow-sm border border-[#957fef]/30"
                    : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                HTTPS
              </button>
              <button
                type="button"
                onClick={() => setProtocolChoice('http')}
                aria-pressed={protocolChoice === 'http'}
                aria-label="Use HTTP"
                className={clsx(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                  protocolChoice === 'http'
                    ? "bg-white text-zinc-900 shadow-sm border border-zinc-200"
                    : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                HTTP
              </button>
              <button
                type="button"
                onClick={() => setProtocolChoice('both')}
                aria-pressed={protocolChoice === 'both'}
                aria-label="Scan both HTTP and HTTPS"
                className={clsx(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                  protocolChoice === 'both'
                    ? "bg-white text-[#307351] shadow-sm border border-[#307351]/30"
                    : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                Scan Both
              </button>
            </div>
          </div>

          <div className="relative">
            <div
              className={clsx(
                "absolute -inset-1 rounded-lg blur transition duration-700",
                mode === 'smart'
                  ? "bg-gradient-to-r from-purple-500 via-[#712f79] to-amber-500 opacity-30 group-hover:opacity-70"
                  : "opacity-0"
              )}
            ></div>
            <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center bg-white rounded-lg p-2 shadow-xl ring-1 ring-zinc-900/5 gap-2 overflow-hidden">
              <div className="flex items-center flex-1 min-w-0">
                <div className="pl-2 sm:pl-4 pr-2 text-zinc-400 shrink-0">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <input
                  type="text"
                  required
                  aria-label="Website URL"
                  placeholder=" Enter website URL (e.g., example.com)"
                  className="w-full min-w-0 bg-transparent border-0 focus:ring-0 text-zinc-900 placeholder-zinc-400 h-10 sm:h-12 text-base"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className={twMerge(
                  "w-full sm:w-auto sm:ml-2 px-4 sm:px-6 py-2.5 sm:py-2.5 rounded-md font-medium text-white transition-all flex items-center justify-center gap-2 shrink-0",
                  isLoading 
                    ? "bg-zinc-400 cursor-not-allowed" 
                    : mode === 'smart'
                      ? "bg-gradient-to-r from-purple-600 to-amber-500 hover:from-purple-700 hover:to-amber-600 shadow-lg hover:shadow-xl"
                      : mode === 'advanced'
                        ? "bg-zinc-900 hover:bg-zinc-800 shadow-lg hover:shadow-xl"
                        : "bg-[#957fef] hover:bg-[#712f79] shadow-lg hover:shadow-xl"
                )}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="hidden sm:inline text-sm">
                      {mode === 'smart' ? 'SMART…' : 'Scanning…'}
                    </span>
                  </>
                ) : (
                  <>
                    {mode === 'smart' && <Sparkles className="w-4 h-4" />}
                    {mode === 'advanced' && <Lock className="w-4 h-4" />}
                    Scan Now
                  </>
                )}
              </button>
              {/* Gradient load bar along bottom edge - fills left-to-right with ease-out */}
              {(isLoading || loadProgress > 0) && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-1 rounded-b-lg bg-zinc-200/80 overflow-hidden"
                  aria-hidden
                >
                  <div
                    className="h-full bg-gradient-to-r from-[#957fef] via-[#712f79] to-[#307351] transition-[width] duration-150 ease-out"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
              )}
            </div>
            {isLoading && loadStatus && (
              <p
                className={twMerge(
                  'mt-3 text-center text-sm font-medium animate-in fade-in duration-300',
                  mode === 'smart'
                    ? 'text-purple-700'
                    : mode === 'advanced'
                      ? 'text-zinc-700'
                      : 'text-[#712f79]',
                )}
                aria-live="polite"
              >
                {loadStatus}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            {([
              ['all', 'All pillars'],
              ['webmcp', 'WebMCP'],
              ['mcp', 'Server MCP'],
              ['ai-seo', 'AI SEO'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setScope(id)}
                className={clsx(
                  'px-3 py-1.5 rounded-md text-xs font-medium border',
                  scope === id ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white text-zinc-600 border-zinc-200',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-sm text-zinc-600">
            <input
              type="checkbox"
              checked={runtime}
              onChange={(e) => setRuntime(e.target.checked)}
              className="rounded border-zinc-300 text-[#957fef] focus:ring-[#957fef]"
            />
            <span>Live Chromium runtime pass (SPA hydration, registerTool, runtime errors)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-sm text-zinc-600">
            <input
              type="checkbox"
              checked={localOnly}
              onChange={(e) => {
                const next = e.target.checked;
                setLocalOnly(next);
                if (next) {
                  setPrivateScan(true);
                  if (mode === 'smart') setMode('advanced');
                }
              }}
              className="rounded border-zinc-300 text-[#957fef] focus:ring-[#957fef]"
            />
            <span>Local-only / no AI — skip Gemini SMART. For fully offline files, use the CLI or desktop app.</span>
          </label>

          {/* Private scan */}
          <label className="flex items-center gap-2 cursor-pointer text-sm text-zinc-600">
            <input
              type="checkbox"
              checked={privateScan}
              onChange={(e) => setPrivateScan(e.target.checked)}
              className="rounded border-zinc-300 text-[#957fef] focus:ring-[#957fef]"
            />
            <span>Private scan — don&apos;t add my site to the leaderboard</span>
          </label>

          {/* Premium Auth Input */}
          {(mode === 'advanced' || mode === 'smart') && (
            <div className="animate-in fade-in slide-in-from-top-2">
              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4">
                <label className="block text-sm font-medium text-zinc-700 mb-2 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-zinc-400" />
                  Authentication Token (Optional)
                </label>
                <input
                  type="password"
                  placeholder="Bearer token or Session cookie"
                  className="w-full rounded-md border-zinc-300 shadow-sm focus:border-zinc-500 focus:ring-zinc-500 text-sm"
                  value={authToken}
                  onChange={(e) => setAuthToken(e.target.value)}
                />
                <p className="mt-2 text-xs text-zinc-500">
                  Provide a session token to scan behind authentication walls. 
                  <span className="font-medium text-zinc-700 ml-1">
                    Credentials are processed in memory and never stored.
                  </span>
                </p>
              </div>
            </div>
          )}
        </form>

        <p className="mt-3 text-center text-xs sm:text-sm text-zinc-500 px-1">
          Checks for WebMCP compliance, AI-readiness, and semantic structure.
          <span className="ml-1 text-xs opacity-75">Rate limit: 10 scans per 15 minutes.</span>
        </p>
      </div>
    </div>
  );
}
