/**
 * Stats counter: visits and scans.
 * Uses API endpoints (Cloud Function) - no Firebase client SDK needed.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Users, Search } from 'lucide-react';

export function StatsCounter({ scansToAdd = 0 }: { scansToAdd?: number }) {
  const [visits, setVisits] = useState<number>(0);
  const [scans, setScans] = useState<number>(0);
  const [visitsJustUpdated, setVisitsJustUpdated] = useState(false);
  const [scansJustUpdated, setScansJustUpdated] = useState(false);
  const prevScansToAddRef = useRef(0);
  const visitRecordedRef = useRef(false);

  // Fetch current stats on mount
  useEffect(() => {
    fetch('/api/stats')
      .then((r) => r.json())
      .then((data: { visits?: number; scans?: number }) => {
        setVisits(typeof data.visits === 'number' ? data.visits : 0);
        setScans(typeof data.scans === 'number' ? data.scans : 0);
      })
      .catch(() => {});
  }, []);

  // Record visit once per session
  useEffect(() => {
    if (visitRecordedRef.current) return;
    visitRecordedRef.current = true;

    const sessionKey = 'webmcp_visit_recorded';
    if (sessionStorage.getItem(sessionKey)) return;
    sessionStorage.setItem(sessionKey, '1');

    fetch('/api/stats/visit', { method: 'POST' })
      .then((r) => r.json())
      .then((data: { visits?: number; scans?: number }) => {
        if (typeof data.visits === 'number') {
          setVisits(data.visits);
          setVisitsJustUpdated(true);
          setTimeout(() => setVisitsJustUpdated(false), 600);
        }
      })
      .catch(() => {
        setVisits((prev) => prev + 1);
      });
  }, []);

  // Record scans when scansToAdd increases
  useEffect(() => {
    const delta = scansToAdd - prevScansToAddRef.current;
    if (delta <= 0) return;

    prevScansToAddRef.current = scansToAdd;

    fetch('/api/stats/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: delta }),
    })
      .then((r) => r.json())
      .then((data: { visits?: number; scans?: number }) => {
        if (typeof data.scans === 'number') {
          setScans(data.scans);
          setScansJustUpdated(true);
          setTimeout(() => setScansJustUpdated(false), 600);
        }
      })
      .catch(() => {
        setScans((prev) => prev + delta);
      });
  }, [scansToAdd]);

  const formatNum = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return n.toString();
  };

  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-lg border border-[#e5e5e5] bg-[#e5e5e5]/50 px-2.5 py-1.5 sm:px-3 sm:py-2 print:hidden">
      <div className="flex items-center gap-1.5 sm:gap-2 text-zinc-600">
        <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#957fef] shrink-0" />
        <span
          className={`text-xs sm:text-sm font-medium transition-all duration-300 ${
            visitsJustUpdated ? 'scale-110 text-[#957fef]' : ''
          }`}
        >
          {formatNum(visits)}
        </span>
        <span className="text-[10px] sm:text-xs text-zinc-400">visits</span>
      </div>
      <div className="h-3 sm:h-4 w-px bg-zinc-200 flex-shrink-0" />
      <div className="flex items-center gap-1.5 sm:gap-2 text-zinc-600">
        <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#957fef] shrink-0" />
        <span
          className={`text-xs sm:text-sm font-medium transition-all duration-300 ${
            scansJustUpdated ? 'scale-110 text-[#957fef]' : ''
          }`}
        >
          {formatNum(scans)}
        </span>
        <span className="text-[10px] sm:text-xs text-zinc-400">scans</span>
      </div>
    </div>
  );
}
