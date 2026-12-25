/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ScannerForm } from './components/ScannerForm';
import { ResultsDashboard } from './components/ResultsDashboard';
import { StatsCounter } from './components/StatsCounter';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';
import { ChangelogPage } from './components/ChangelogPage';
import { DesktopPage } from './components/DesktopPage';
import { TopScoresLeaderboard } from './components/TopScoresLeaderboard';
import { WhatIsWebMCPPage } from './components/WhatIsWebMCPPage';
import { PrivacyPage } from './components/PrivacyPage';
import { fetchLeaderboard, type LeaderboardRecord, type ScanType } from './lib/leaderboard';
import { recordSponsorClick } from './firebase';
import { getAppCheckToken } from './firebase';
import { AdvertisersPanel, SHOW_ADVERTISERS } from './components/AdvertisersPanel';
import { SiteHeader, type SiteView } from './components/SiteHeader';
import { ZAIN_BIO, HARUN_BIO, PORTFOLIO_DESCRIPTION } from './data/people';
import { withUtmParams } from './lib/url';
import { AlertTriangle, Monitor } from 'lucide-react';
import { AdminSmartPage } from './components/AdminSmartPage';
import { CapabilityGuide } from './components/CapabilityGuide';
import SponsorsPage from './components/SponsorsPage';

const VIEW_PATHS = { scan: '', about: '/about', contact: '/contact', privacy: '/privacy', changelog: '/changelog', sponsors: '/sponsors', leaderboard: '/leaderboard', webmcp: '/what-is-webmcp', desktop: '/desktop' } as const;
const PATH_VIEWS: Record<string, SiteView> = { '': 'scan', '/about': 'about', '/contact': 'contact', '/privacy': 'privacy', '/changelog': 'changelog', '/sponsors': 'sponsors', '/leaderboard': 'leaderboard', '/what-is-webmcp': 'webmcp', '/desktop': 'desktop' };
const VIEW_META: Record<SiteView, { title: string; description: string }> = {
  scan: {
    title: 'Free WebMCP SMART Scanner | AI Agent Readiness + Gemini Fix Recommendations',
    description: 'Free WebMCP Scanner for browser WebMCP, server-side MCP, and AI SEO. Live Chromium runtime checks, local-only privacy mode, safety auditing, CLI, and GitHub Actions. No signup.',
  },
  about: {
    title: 'About WebMCP Compliance | Free AI Readiness Checker & MCP Scanner',
    description: 'What is WebMCP compliance? Learn why AI agents need llms.txt, robots.txt, MCP manifest. Implementation guide for ChatGPT, Claude, Perplexity visibility. Free scanner.',
  },
  contact: {
    title: 'Contact WebMCP Scan | Feedback, Sponsorship, AI Readiness Help',
    description: 'Contact WebMCP Scan for feedback, sponsorship, or help making your site AI-ready. Get advice on MCP compliance, ChatGPT indexing, and AI visibility.',
  },
  privacy: {
    title: 'Privacy Policy | WebMCP Scan',
    description: 'How WebMCP Scan collects, uses, and shares data: scans, rate limits, leaderboard, SMART mode, Firebase, and third-party processors.',
  },
  changelog: {
    title: 'WebMCP Scanner Changelog | New Features, AI Readiness Updates',
    description: 'WebMCP Scan changelog. New checks, scoring updates, llms.txt, robots.txt, structured data improvements. Free AI agent readiness scanner updates.',
  },
  sponsors: {
    title: 'Sponsors | WebMCP Scan - Free IT and AI Maturity Assessment for Small Business',
    description: 'Meet the sponsors behind WebMCP Scan: ITSGovernance, 128 guided self-assessments for IT, cybersecurity and AI, with one full assessment free, and BZB Digital, applied AI consulting.',
  },
  leaderboard: {
    title: 'Top AI-Ready Websites | WebMCP Scanner Leaderboard',
    description: 'Leaderboard of highest-scoring websites by WebMCP compliance. Top sites ready for ChatGPT, Claude, Perplexity. Run a free scan to join.',
  },
  webmcp: {
    title: 'What Is WebMCP? Complete Guide 2026 | MCP vs WebMCP, Chrome 146',
    description: 'WebMCP explained: browser standard for AI agents. WebMCP vs MCP, Chrome 146, how to make your site AI-ready for ChatGPT, Claude, Perplexity. Free scanner.',
  },
  desktop: {
    title: 'WebMCP Scanner for Windows & Mac | Free Desktop App',
    description: 'Download WebMCP Scanner free for Windows and macOS. Native app with Standard, Advanced, and SMART scan modes, scheduler, and exports.',
  },
};

function currentPath(): string {
  const rawBase = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');
  const base = rawBase === '' || rawBase === '/' ? '' : rawBase;
  return window.location.pathname.replace(base, '').replace(/\/$/, '') || '';
}

function getViewFromUrl(): SiteView {
  return PATH_VIEWS[currentPath()] ?? 'scan';
}

export default function App() {
  const [view, setView] = useState<SiteView>(getViewFromUrl);
  const [isAdmin, setIsAdmin] = useState(() => currentPath() === '/admin');

  useEffect(() => {
    const sync = () => {
      setView(getViewFromUrl());
      setIsAdmin(currentPath() === '/admin');
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const setViewAndUrl = (v: SiteView) => {
    setView(v);
    const rawBase = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');
    const base = rawBase === '' || rawBase === '/' ? '' : rawBase;
    const path = base + (VIEW_PATHS[v] ? VIEW_PATHS[v] : '');
    const targetPath = path || (base ? base + '/' : '/');
    if (window.location.pathname !== targetPath && window.location.pathname !== path + '/') {
      window.history.replaceState(null, '', targetPath);
    }
  };

  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [failedScans, setFailedScans] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [totalScansCompleted, setTotalScansCompleted] = useState(0);
  const [leaderboardByType, setLeaderboardByType] = useState<Record<ScanType, LeaderboardRecord[]>>({
    regular: [],
    advanced: [],
    smart: [],
  });
  const [activeLeaderboardType, setActiveLeaderboardType] = useState<ScanType>('regular');

  const refreshLeaderboards = async () => {
    const [regular, advanced, smart] = await Promise.all([
      fetchLeaderboard('regular', 20),
      fetchLeaderboard('advanced', 20),
      fetchLeaderboard('smart', 20),
    ]);
    setLeaderboardByType({ regular, advanced, smart });
  };

  useEffect(() => {
    refreshLeaderboards();
  }, []);

  useEffect(() => {
    if (view === 'leaderboard') {
      refreshLeaderboards();
    }
  }, [view]);

  useEffect(() => {
    if (view === 'sponsors') return;
    const meta = VIEW_META[view];
    const rawBase = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '') || '';
    const base = rawBase === '' || rawBase === '/' ? '' : rawBase;
    const pathSeg = VIEW_PATHS[view] || '';
    const path = (base + (pathSeg ? '/' + pathSeg.replace(/^\//, '') : '')).replace(/\/+/g, '/') || '/';
    const canonicalUrl = `${window.location.origin}${path}`;

    document.title = meta.title;
    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.setAttribute('name', 'description');
      document.head.appendChild(description);
    }
    description.setAttribute('content', meta.description);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    let ogUrl = document.querySelector('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.setAttribute('content', canonicalUrl);
  }, [view]);

  const handleScan = async (input: string | string[], options?: { authToken?: string; advanced?: boolean; smart?: boolean; scanType?: ScanType; privateScan?: boolean; scope?: 'all' | 'webmcp' | 'mcp' | 'ai-seo'; runtime?: boolean; localOnly?: boolean }) => {
    setIsLoading(true);
    setError(null);
    setResults([]);
    setFailedScans([]);

    const withTimeout = async <T,>(promise: Promise<T>, ms: number, code: string): Promise<T> => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(code)), ms);
      });
      try {
        return await Promise.race([promise, timeoutPromise]);
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    };

    let appCheckToken: string | null = null;
    const urls = Array.isArray(input) ? input : [input];
    const scanType: ScanType = options?.scanType ?? (options?.smart ? 'smart' : options?.advanced ? 'advanced' : 'regular');
    setActiveLeaderboardType(scanType);
    const newResults: any[] = [];
    const newFailedScans: string[] = [];

    let rateLimitHit = false;
    let smartLimitHit = false;
    let appCheckFailed = false;
    let timeoutHit = false;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const SCAN_TIMEOUT_MS = 55_000; // Backend has 60s; abort slightly earlier so user gets feedback
    const APPCHECK_TIMEOUT_MS = 25_000;

    try {
      const skipAppCheck = import.meta.env.VITE_SKIP_APPCHECK === 'true' || import.meta.env.VITE_SKIP_APPCHECK === '1';
      if (options?.smart && !skipAppCheck) {
        try {
          appCheckToken = await withTimeout(getAppCheckToken(false), APPCHECK_TIMEOUT_MS, 'APPCHECK_TIMEOUT');
          if (!appCheckToken) {
            appCheckToken = await withTimeout(getAppCheckToken(true), APPCHECK_TIMEOUT_MS, 'APPCHECK_TIMEOUT');
          }
        } catch {
          // App Check is optional on the client. The API decides whether a token is required.
        }
        if (appCheckToken) {
          headers['X-Firebase-AppCheck'] = appCheckToken;
        }
      }

      await Promise.all(urls.map(async (url) => {
        try {
          const controller = new AbortController();
          const requestPromise = fetch('/api/scan', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              url,
              authToken: options?.authToken,
              advanced: options?.advanced ?? false,
              smart: options?.smart ?? false,
              scanType,
              privateScan: options?.privateScan ?? false,
              scope: options?.scope ?? 'all',
              runtime: options?.runtime ?? false,
              localOnly: options?.localOnly ?? false,
            }),
            signal: controller.signal,
          });

          const res = await withTimeout(
            (async () => {
              const response = await requestPromise;
              return response;
            })(),
            SCAN_TIMEOUT_MS,
            'SCAN_TIMEOUT'
          );

          if (res.status === 401) {
            appCheckFailed = true;
            newFailedScans.push(url);
          } else if (res.status === 429) {
            const errBody = await withTimeout(res.json().catch(() => ({})), 5_000, 'BODY_TIMEOUT');
            if (errBody?.error?.includes('SMART scan limit')) {
              smartLimitHit = true;
            } else {
              rateLimitHit = true;
            }
            newFailedScans.push(url);
          } else if (!res.ok) {
            newFailedScans.push(url);
          } else {
            const data = await withTimeout(res.json(), 8_000, 'BODY_TIMEOUT');
            newResults.push(data);
          }
        } catch (err) {
          if (err instanceof Error && (err.message === 'SCAN_TIMEOUT' || err.message === 'BODY_TIMEOUT' || err.name === 'AbortError')) timeoutHit = true;
          newFailedScans.push(url);
        }
      }));

      setResults(newResults);
      setFailedScans(newFailedScans);
      if (newResults.length > 0) {
        setTotalScansCompleted((c) => c + newResults.length);
        refreshLeaderboards();
      }

      if (appCheckFailed) {
        setError('SMART scan could not verify this browser. Please refresh the page and try again.');
      } else if (smartLimitHit) {
        setError('SMART scan limit: 2 per day. Resets at midnight.');
      } else if (rateLimitHit) {
        setError('Rate limit exceeded: maximum 10 scans per 15 minutes. Please try again later.');
      } else if (timeoutHit) {
        setError('Scan timed out. The server took too long to respond. Try again or use Standard/Advanced mode.');
      } else if (newResults.length === 0 && newFailedScans.length > 0) {
        setError(`Could not scan the following URLs: ${newFailedScans.join(', ')}. Please check if they are accessible.`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Marquee: RAF-based infinite scroll. 3 copies so loop resets before user sees the seam.
  const marqueeTrackRef = useRef<HTMLDivElement>(null);
  const marqueeXRef = useRef(0);
  const isPausedRef = useRef(false);

  useEffect(() => {
    const track = marqueeTrackRef.current;
    if (!track) return;

    let rafId = 0;
    let lastTime = performance.now();
    const DURATION = 40;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const delta = (now - lastTime) / 1000;
      lastTime = now;
      if (isPausedRef.current) return;

      const totalWidth = track.scrollWidth;
      const setWidth = totalWidth / 3; // one full set of sponsors
      if (setWidth <= 0) return;

      const speed = setWidth / DURATION;
      marqueeXRef.current -= speed * delta;

      // Reset exactly at seam (start of 2nd copy) so content matches; 3 copies = buffer so loop is smooth
      while (marqueeXRef.current <= -setWidth) {
        marqueeXRef.current += setWidth;
      }
      track.style.transform = `translate3d(${marqueeXRef.current}px, 0, 0)`;
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-zinc-900 font-sans selection:bg-[#957fef]/30 relative flex flex-col pb-20">
      <SiteHeader view={view} onNavigate={setViewAndUrl} />

      <main className={`flex-1 min-w-0 ${SHOW_ADVERTISERS ? 'md:mr-[220px]' : ''}`}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="max-w-6xl mx-auto">
          {isAdmin ? <AdminSmartPage /> : (
          <AnimatePresence mode="wait">
          {view === 'about' ? (
            <motion.div
              key="about"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <AboutPage />
            </motion.div>
          ) : view === 'contact' ? (
            <motion.div
              key="contact"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <ContactPage />
            </motion.div>
          ) : view === 'changelog' ? (
            <motion.div
              key="changelog"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <ChangelogPage />
            </motion.div>
          ) : view === 'sponsors' ? (
            <motion.div
              key="sponsors"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <SponsorsPage />
            </motion.div>
          ) : view === 'privacy' ? (
            <motion.div
              key="privacy"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <PrivacyPage />
            </motion.div>
          ) : view === 'leaderboard' ? (
            <motion.div
              key="leaderboard"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="max-w-4xl mx-auto pt-4">
                <h1 className="text-2xl font-bold text-zinc-900 mb-2 text-center">Global Leaderboard</h1>
                <p className="text-zinc-500 text-sm text-center mb-6">Top 20 highest-scoring websites by scan type</p>
                <TopScoresLeaderboard
                  records={leaderboardByType[activeLeaderboardType]}
                  activeType={activeLeaderboardType}
                  onTypeChange={setActiveLeaderboardType}
                  showHeading={false}
                />
              </div>
            </motion.div>
          ) : view === 'webmcp' ? (
            <motion.div
              key="webmcp"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <WhatIsWebMCPPage onScanClick={() => setViewAndUrl('scan')} />
            </motion.div>
          ) : view === 'desktop' ? (
            <motion.div
              key="desktop"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <DesktopPage />
            </motion.div>
          ) : (
            <motion.div
              key="scan"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
          {/* Header */}
          <div className="text-center mb-12 sm:mb-20 space-y-4 print:hidden">
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 mb-8 sm:mb-12">
              <div className="inline-flex items-center justify-center p-2 bg-[#957fef]/10 rounded-full">
                <img src={`${import.meta.env.BASE_URL}text_logo.png`} alt="WebMCP Standard Scanner" className="h-6 sm:h-8 w-auto object-contain" />
              </div>
              <StatsCounter scansToAdd={totalScansCompleted} />
            </div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-900 leading-tight">
              Is your website <span className="bg-[#957fef] text-white px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg shadow-sm inline-block mt-1">AI Ready?</span>
            </h1>
            <p className="max-w-2xl mx-auto text-base sm:text-lg text-zinc-600 px-1">
              Free scans for browser WebMCP, server-side MCP, and AI SEO — with optional live Chromium runtime checks and schema-validated SMART fixes.
            </p>
            <p className="text-xs sm:text-sm text-zinc-500">
              by{' '}
              <a
                href={withUtmParams('https://thehiflex.com', 'credits')}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#957fef] hover:text-[#712f79] hover:underline font-medium"
                aria-label="Harun - Portfolio"
                data-description={PORTFOLIO_DESCRIPTION}
              >
                Harun
              </a>
              {' & '}
              <a
                href={withUtmParams('https://www.linkedin.com/in/zainukhan/', 'credits')}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#957fef] hover:text-[#712f79] hover:underline font-medium"
                aria-label="Zain Khan - LinkedIn"
                data-bio={ZAIN_BIO}
              >
                Zain Khan
              </a>
            </p>
          </div>

          {/* Scanner Form */}
          <div className="mb-10 sm:mb-16 print:hidden">
            <ScannerForm onScan={handleScan} isLoading={isLoading} onDesktopClick={() => setViewAndUrl('desktop')} />
            {error && (
              <div className="mt-4 text-center text-red-500 bg-red-50 p-3 rounded-lg max-w-md mx-auto border border-red-100">
                {error}
              </div>
            )}
          </div>

          {/* Partial Failure Warning */}
          {failedScans.length > 0 && results.length > 0 && (
            <div className="mb-6 sm:mb-8 max-w-4xl mx-auto p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-amber-800 text-sm">
                <span className="font-semibold block mb-1">Partial Scan Complete</span>
                The following URLs could not be reached or scanned:
                <ul className="list-disc list-inside mt-1 ml-1 space-y-1 text-amber-700">
                  {failedScans.map(url => <li key={url} className="break-all">{url}</li>)}
                </ul>
              </div>
            </div>
          )}

          {/* Desktop upgrade CTA - shown after scan */}
          {results.length > 0 && (
            <div className="mb-8 max-w-4xl mx-auto p-4 bg-[#957fef]/10 border border-[#957fef]/20 rounded-xl">
              <p className="text-zinc-700 text-center mb-2">
                <strong>Get the desktop app</strong> for Advanced + SMART scans, scheduling, and more — free for Windows & Mac.
              </p>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setViewAndUrl('desktop')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#957fef] hover:bg-[#712f79] text-white font-medium text-sm transition-colors"
                >
                  <Monitor className="w-4 h-4" />
                  View Desktop App
                </button>
              </div>
            </div>
          )}

          {/* Results */}
          <div className="space-y-12">
            {results.map((result, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.08 }}
              >
                <ResultsDashboard data={result} />
              </motion.div>
            ))}
          </div>
          {results.length === 0 && <CapabilityGuide />}
            </motion.div>
          )}
          </AnimatePresence>
          )}
        </div>

      </div>
      </main>
      {SHOW_ADVERTISERS && <AdvertisersPanel />}
      {/* Fixed sponsors footer */}
      <footer className="fixed bottom-0 left-0 right-0 border-t border-zinc-200 bg-zinc-900 print:hidden z-10" style={{ height: '52px' }}>
        <a
          href="/sponsors"
          className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded bg-zinc-900/90 px-2 py-1 text-xs font-medium text-white hover:text-[#957fef]"
        >
          Sponsors
        </a>
        <div
          style={{ overflow: 'hidden', width: '100%', height: '100%', display: 'flex', alignItems: 'center' }}
          onMouseEnter={() => { isPausedRef.current = true; }}
          onMouseLeave={() => { isPausedRef.current = false; }}
        >
          <div ref={marqueeTrackRef} className="flex w-max" style={{ willChange: 'transform' }}>
            {((): { id: string; href: string; label: string; img: string | null; dark: boolean; large?: boolean; invert?: boolean; ariaLabel?: string; dataBio?: string }[] => {
              const sponsors = [
                { id: 'veox', href: 'https://veox.ai/', label: 'Veox', img: `${import.meta.env.BASE_URL}white-logo.svg`, dark: false },
                { id: 'revmatics', href: 'https://revmatics.ai/', label: 'Revmatics', img: `${import.meta.env.BASE_URL}revmatics.png`, dark: false },
                { id: 'bzb-digital', href: 'https://bzbdigital.com', label: 'BZB Digital', img: `${import.meta.env.BASE_URL}bzb-logo-long.png`, dark: false },
                { id: 'its-governance', href: 'https://itsgovernance.com/', label: 'ITSGovernance', img: `${import.meta.env.BASE_URL}sponsors/itsgovernance-logo.png`, dark: true, invert: true, ariaLabel: 'ITSGovernance.com', dataBio: ZAIN_BIO },
                { id: 'its-metrics', href: 'https://itsmetrics.com/', label: 'ITSMetrics', img: `${import.meta.env.BASE_URL}sponsors/itsmetrics-logo.svg`, dark: false, ariaLabel: 'ITSMetrics.com' },
                { id: 'shademont', href: 'https://shademont.net/', label: 'Shademont', img: `${import.meta.env.BASE_URL}logo-white.png`, dark: true },
                { id: 'ostrich-ai', href: 'https://www.ostrich-ai.com/', label: 'Ostrich AI', img: `${import.meta.env.BASE_URL}ostrich.png`, dark: false, large: true },
              ];
              return [...sponsors, ...sponsors, ...sponsors];
            })().map((s, i) => (
              <a
                key={i}
                href={withUtmParams(s.href, 'sponsors')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => recordSponsorClick(s.id)}
                className="flex items-center justify-center mx-8 shrink-0 hover:opacity-80 transition-opacity"
                style={{ height: '52px' }}
                {...(s.ariaLabel && { 'aria-label': s.ariaLabel })}
                {...(s.dataBio && { 'data-bio': s.dataBio })}
              >
                {s.img ? (
                  <img
                    src={s.img}
                    alt={s.label}
                    className={`${s.large ? 'h-12' : 'h-8'} w-auto object-contain`}
                    style={{
                      background: s.dark ? 'transparent' : undefined,
                      filter: s.invert ? 'brightness(0) invert(1)' : undefined,
                    }}
                  />
                ) : (
                  <span className="text-white font-semibold text-sm tracking-tight">{s.label}</span>
                )}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

