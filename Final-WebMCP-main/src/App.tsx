/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ScannerForm } from './components/ScannerForm';
import { ResultsDashboard } from './components/ResultsDashboard';
import { StatsCounter } from './components/StatsCounter';
import { AboutPage } from './components/AboutPage';
import { AdvertisersPanel, SHOW_ADVERTISERS } from './components/AdvertisersPanel';
import { Sparkles, AlertTriangle, Search, BookOpen } from 'lucide-react';
import { clsx } from 'clsx';

export default function App() {
  const [view, setView] = useState<'scan' | 'about'>('scan');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [failedScans, setFailedScans] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [totalScansCompleted, setTotalScansCompleted] = useState(0);

  const handleScan = async (input: string | string[], options?: { authToken?: string }) => {
    setIsLoading(true);
    setError(null);
    setResults([]);
    setFailedScans([]);
    
    const urls = Array.isArray(input) ? input : [input];
    const newResults: any[] = [];
    const newFailedScans: string[] = [];

    let rateLimitHit = false;
    await Promise.all(urls.map(async (url) => {
      try {
        const res = await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            url,
            authToken: options?.authToken 
          }),
        });
        
        if (res.status === 429) {
          rateLimitHit = true;
          newFailedScans.push(url);
        } else if (!res.ok) {
          newFailedScans.push(url);
        } else {
          const data = await res.json();
          newResults.push(data);
        }
      } catch (err) {
        newFailedScans.push(url);
      }
    }));

    setResults(newResults);
    setFailedScans(newFailedScans);
    if (newResults.length > 0) {
      setTotalScansCompleted((c) => c + newResults.length);
    }
    setIsLoading(false);

    if (rateLimitHit) {
      setError('Rate limit exceeded: maximum 10 scans per 15 minutes. Please try again later.');
    } else if (newResults.length === 0 && newFailedScans.length > 0) {
      setError(`Could not scan the following URLs: ${newFailedScans.join(', ')}. Please check if they are accessible.`);
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900 font-sans selection:bg-[#957fef]/30 relative flex flex-col md:flex-row">
      <div className={`flex-1 min-w-0 ${SHOW_ADVERTISERS ? 'md:mr-[220px]' : ''}`}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="max-w-6xl mx-auto">
          {/* View Switch */}
          <div className="flex justify-center mb-6 print:hidden">
            <div className="bg-zinc-100 p-1 rounded-full inline-flex">
              <button
                type="button"
                onClick={() => setView('scan')}
                className={clsx(
                  'flex items-center gap-2 px-4 sm:px-6 py-2 rounded-full text-sm font-medium transition-all',
                  view === 'scan' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'
                )}
              >
                <Search className="w-4 h-4" />
                Scan
              </button>
              <button
                type="button"
                onClick={() => setView('about')}
                className={clsx(
                  'flex items-center gap-2 px-4 sm:px-6 py-2 rounded-full text-sm font-medium transition-all',
                  view === 'about' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'
                )}
              >
                <BookOpen className="w-4 h-4" />
                About
              </button>
            </div>
          </div>

          {view === 'about' ? (
            <AboutPage />
          ) : (
            <>
          {/* Header */}
          <div className="text-center mb-12 sm:mb-20 space-y-4 print:hidden">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="WebMCP"
              className="h-12 sm:h-14 mx-auto mb-6 object-contain"
            />
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 mb-8 sm:mb-12">
              <div className="inline-flex items-center justify-center p-2 bg-[#957fef]/10 rounded-full">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#957fef] mr-2" />
              <span className="text-xs sm:text-sm font-medium text-[#957fef] uppercase tracking-wide">WebMCP Standard Scanner</span>
              </div>
              <StatsCounter scansToAdd={totalScansCompleted} />
            </div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-900 leading-tight">
              Is your website <span className="bg-[#957fef] text-white px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg shadow-sm inline-block mt-1">AI Ready?</span>
            </h1>
            <p className="max-w-2xl mx-auto text-base sm:text-lg text-zinc-600 px-1">
              Scan your URL to assess compatibility with the Web Model Context Protocol (WebMCP) and AI agents.
            </p>
            <p className="text-xs sm:text-sm text-zinc-500">
              by{' '}
              <a
                href="https://thehiflex.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#957fef] hover:text-[#712f79] hover:underline font-medium"
              >
                Harun
              </a>
              {' & '}
              <a
                href="https://www.linkedin.com/in/zainukhan/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#957fef] hover:text-[#712f79] hover:underline font-medium"
              >
                Zain Khan
              </a>
            </p>
            <p className="text-xs sm:text-sm text-zinc-500">
              Like this page?{' '}
              <a
                href="https://www.gofundme.com/f/zhg7v-fund-my-technology-journey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#957fef] hover:text-[#712f79] hover:underline font-medium"
              >
                Donate to my GoFundMe
              </a>
              {' '}to keep it free for everybody.
            </p>
          </div>

          {/* Scanner Form */}
          <div className="mb-10 sm:mb-16 print:hidden">
            <ScannerForm onScan={handleScan} isLoading={isLoading} />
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

          {/* Results */}
          <div className="space-y-12">
            {results.map((result, index) => (
              <div key={index}>
                <ResultsDashboard data={result} />
              </div>
            ))}
          </div>

          {/* Footer */}
          <footer className="mt-12 sm:mt-20 pt-6 sm:pt-8 pb-4 sm:pb-6 border-t border-zinc-200 flex flex-col items-center gap-4 print:hidden">
            <a
              href="https://itsgovernance.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-stretch select-none hover:opacity-90 transition-opacity"
            >
              <div className="bg-[#1c110a] text-white px-2 py-0.5 sm:px-3 sm:py-1 font-bold text-lg sm:text-2xl tracking-tighter flex items-center relative">
                IT'S
                <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-[#1c110a] transform rotate-45" />
              </div>
              <div className="bg-[#307351] text-white px-2 py-0.5 sm:px-3 sm:py-1 font-bold text-lg sm:text-2xl tracking-tighter flex items-center">
                GOVERNANCE
              </div>
            </a>
          </footer>
            </>
          )}
        </div>

      </div>
      </div>
      {SHOW_ADVERTISERS && <AdvertisersPanel />}
    </div>
  );
}

