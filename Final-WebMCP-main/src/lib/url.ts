/**
 * Appends UTM parameters so destination sites can see traffic came from webmcpscan.com.
 */
export function withUtmParams(url: string, campaign?: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set('utm_source', 'webmcpscan.com');
    u.searchParams.set('utm_medium', 'referral');
    if (campaign) u.searchParams.set('utm_campaign', campaign);
    return u.toString();
  } catch {
    return url;
  }
}
