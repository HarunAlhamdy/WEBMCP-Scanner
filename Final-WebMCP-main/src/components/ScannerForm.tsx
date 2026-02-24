import React, { useState } from 'react';
import { Search, Loader2, Globe, Shield, Layers, Lock, Zap } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ScannerFormProps {
  onScan: (url: string | string[], options?: { authToken?: string }) => void;
  isLoading: boolean;
}

export function ScannerForm({ onScan, isLoading }: ScannerFormProps) {
  const [url, setUrl] = useState('');
  const [showProtocolPrompt, setShowProtocolPrompt] = useState(false);
  const [candidateUrl, setCandidateUrl] = useState('');
  const [mode, setMode] = useState<'standard' | 'advanced'>('standard');
  const [authToken, setAuthToken] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    // Check for protocol
    if (!url.match(/^https?:\/\//i)) {
      setCandidateUrl(url);
      setShowProtocolPrompt(true);
      return;
    }

    onScan(url, mode === 'advanced' ? { authToken } : undefined);
  };

  const handleProtocolSelect = (type: 'https' | 'http' | 'both') => {
    setShowProtocolPrompt(false);
    const options = mode === 'advanced' ? { authToken } : undefined;
    if (type === 'both') {
      onScan([`https://${candidateUrl}`, `http://${candidateUrl}`], options);
    } else {
      onScan(`${type}://${candidateUrl}`, options);
    }
  };

  const featureList = mode === 'advanced' ? (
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
          </div>
        </div>

        {/* Features - between toggle and URL input */}
        <div className={clsx(
          "mb-4 rounded-lg border p-3 sm:p-4 shadow-sm",
          mode === 'advanced' ? "bg-zinc-900/5 border-zinc-200" : "bg-zinc-50/80 border-zinc-200"
        )}>
          <h3 className={clsx("font-semibold mb-2 flex items-center gap-2 text-xs sm:text-sm", mode === 'advanced' ? "text-zinc-800" : "text-zinc-700")}>
            {mode === 'advanced' ? <Zap className="w-4 h-4 text-amber-500 fill-amber-500" /> : <Shield className="w-4 h-4 text-[#957fef]" />}
            {mode === 'advanced' ? 'Advanced scan features(All Standard Features Plus: ) ( All Standard Features + )' : 'Standard Scan Features'}
          </h3>
          <ul className="space-y-1.5 text-xs sm:text-sm text-zinc-600 grid grid-cols-1 sm:grid-cols-2 gap-x-4 sm:gap-x-6">
            {featureList}
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="relative group space-y-4">
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#957fef] via-[#712f79] to-[#307351] rounded-lg blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
            <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center bg-white rounded-lg p-2 shadow-xl ring-1 ring-zinc-900/5 gap-2">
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
                    : mode === 'advanced' ? "bg-zinc-900 hover:bg-zinc-800 shadow-lg hover:shadow-xl" : "bg-[#957fef] hover:bg-[#712f79] shadow-lg hover:shadow-xl"
                )}
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    {mode === 'advanced' && <Lock className="w-4 h-4" />}
                    Scan Now
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Premium Auth Input */}
          {mode === 'advanced' && (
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

        {/* Protocol Selection Modal */}
        {showProtocolPrompt && (
          <div className="absolute top-full left-0 right-0 mt-4 p-4 sm:p-6 bg-white rounded-xl shadow-2xl border border-zinc-200 z-50 animate-in fade-in slide-in-from-top-2 max-h-[85vh] overflow-y-auto">
            <h3 className="text-base sm:text-lg font-semibold text-zinc-900 mb-2">Select Protocol</h3>
            <p className="text-zinc-500 mb-4 text-sm">
              You didn't specify a protocol. Which version of <strong>{candidateUrl}</strong> would you like to scan?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
              <button
                onClick={() => handleProtocolSelect('https')}
                className="flex flex-col items-center justify-center p-4 rounded-lg bg-[#957fef]/10 hover:bg-[#957fef]/20 border border-[#957fef]/30 transition-colors"
              >
                <Shield className="w-6 h-6 text-[#957fef] mb-2" />
                <span className="font-medium text-[#712f79]">HTTPS</span>
                <span className="text-xs text-[#957fef] mt-1">Recommended</span>
              </button>
              <button
                onClick={() => handleProtocolSelect('http')}
                className="flex flex-col items-center justify-center p-4 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 transition-colors"
              >
                <Globe className="w-6 h-6 text-zinc-600 mb-2" />
                <span className="font-medium text-zinc-900">HTTP</span>
                <span className="text-xs text-zinc-500 mt-1">Legacy</span>
              </button>
              <button
                onClick={() => handleProtocolSelect('both')}
                className="flex flex-col items-center justify-center p-4 rounded-lg bg-[#307351]/10 hover:bg-[#307351]/20 border border-[#307351]/30 transition-colors"
              >
                <Layers className="w-6 h-6 text-[#307351] mb-2" />
                <span className="font-medium text-[#307351]">Scan Both</span>
                <span className="text-xs text-[#307351] mt-1">Comprehensive</span>
              </button>
            </div>
            <button 
              onClick={() => setShowProtocolPrompt(false)}
              className="mt-4 w-full py-2 text-sm text-zinc-500 hover:text-zinc-700"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
