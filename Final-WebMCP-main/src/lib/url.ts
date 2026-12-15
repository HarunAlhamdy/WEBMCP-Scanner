export function withUtmParams(url: string, campaign?: string): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('utm_source', 'webmcpscan.com');
    parsed.searchParams.set('utm_medium', 'referral');
    if (campaign) parsed.searchParams.set('utm_campaign', campaign);
    return parsed.toString();
  } catch {
    return url;
  }
}
