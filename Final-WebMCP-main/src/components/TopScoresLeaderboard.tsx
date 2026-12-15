/**
 * Top 10 highest scores leaderboard for scanned websites.
 */

import React from 'react';
import { Trophy, Medal } from 'lucide-react';
import type { LeaderboardRecord, ScanType } from '../lib/leaderboard';
import { withUtmParams } from '../lib/url';

function truncateUrl(url: string, maxLen: number = 45): string {
  try {
    const u = new URL(url);
    const base = u.origin + u.pathname;
    if (base.length <= maxLen) return base;
    return base.slice(0, maxLen - 3) + '...';
  } catch {
    return url.length > maxLen ? url.slice(0, maxLen - 3) + '...' : url;
  }
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 text-amber-700 shrink-0">
        <Trophy className="w-4 h-4 fill-amber-500 text-amber-600" />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-zinc-200 text-zinc-600 shrink-0">
        <Medal className="w-4 h-4" />
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-700/20 text-amber-800 shrink-0">
        <Medal className="w-4 h-4" />
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-zinc-100 text-zinc-600 text-sm font-medium shrink-0">
      {rank}
    </div>
  );
}

function typeStyles(type: ScanType): {
  title: string;
  scoreClass: string;
  boardClass: string;
  rowClass: string;
} {
  if (type === 'smart') {
    return {
      title: 'SMART (AI)',
      scoreClass: 'text-purple-700',
      boardClass: 'border-purple-200 bg-gradient-to-br from-purple-50/70 to-amber-50/70',
      rowClass: 'hover:bg-white/70',
    };
  }
  if (type === 'advanced') {
    return {
      title: 'Advanced',
      scoreClass: 'text-zinc-900',
      boardClass: 'border-zinc-300 bg-zinc-50/50',
      rowClass: 'hover:bg-zinc-100/70',
    };
  }
  return {
    title: 'Standard',
    scoreClass: 'text-[#957fef]',
    boardClass: 'border-zinc-200 bg-white',
    rowClass: 'hover:bg-zinc-50',
  };
}

export function TopScoresLeaderboard({
  records,
  activeType,
  onTypeChange,
  showHeading = true,
}: {
  records: LeaderboardRecord[];
  activeType: ScanType;
  onTypeChange: (type: ScanType) => void;
  showHeading?: boolean;
}) {
  const style = typeStyles(activeType);
  return (
    <div className="mb-8 max-w-4xl mx-auto print:hidden">
      {showHeading && (
        <h3 className="font-semibold text-zinc-900 flex items-center gap-2 mb-3">
          <Trophy className="w-4 h-4 text-[#957fef]" />
          Top 20 Highest Scores
          <span className="text-xs font-normal text-zinc-500">(global)</span>
        </h3>
      )}
      <div className="flex items-center justify-center gap-2 mb-3">
        {(['regular', 'advanced', 'smart'] as ScanType[]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => onTypeChange(type)}
            className={
              activeType === type
                ? `px-3 py-1.5 rounded-full text-xs font-medium border ${type === 'smart' ? 'bg-gradient-to-r from-purple-600 to-amber-500 text-white border-transparent' : type === 'advanced' ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-[#957fef] text-white border-[#957fef]'}`
                : 'px-3 py-1.5 rounded-full text-xs font-medium border border-zinc-200 text-zinc-600 hover:text-zinc-800 bg-white'
            }
          >
            {typeStyles(type).title}
          </button>
        ))}
      </div>
      <div className={`border rounded-lg overflow-hidden ${style.boardClass}`}>
        <div className="divide-y divide-zinc-100">
          {records.length === 0 ? (
            <div className="px-4 py-8 text-center text-zinc-500 text-sm">
              No scores yet for this scan type. Run a {style.title.toLowerCase()} scan to populate this board.
            </div>
          ) : records.map((record, idx) => (
            <a
              key={`${record.url}-${record.scannedAt}`}
              href={withUtmParams(record.url, 'leaderboard')}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-3 px-4 py-3 transition-colors ${style.rowClass}`}
            >
              <RankBadge rank={idx + 1} />
              <div className="min-w-0 flex-1">
                <span className="font-medium text-zinc-900 block truncate">
                  {truncateUrl(record.url)}
                </span>
                {activeType !== 'regular' && (
                  <span className="text-xs text-zinc-500">
                    {new Date(record.scannedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <span className={`font-semibold shrink-0 ${style.scoreClass}`}>
                {record.totalScore} pts
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
