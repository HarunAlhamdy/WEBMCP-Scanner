/**
 * Global leaderboard - fetches Top 10 highest scan scores from API.
 */

export interface LeaderboardRecord {
  url: string;
  totalScore: number;
  scannedAt: number;
  scanType?: ScanType;
}

export type ScanType = 'regular' | 'advanced' | 'smart';

export async function fetchLeaderboard(type: ScanType, limit: number = 20): Promise<LeaderboardRecord[]> {
  try {
    const url = `${window.location.origin}/api/leaderboard?type=${encodeURIComponent(type)}&limit=${limit}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data.slice(0, limit) : [];
  } catch {
    return [];
  }
}
