import * as cheerio from 'cheerio';

export function loadHtml(html: string) {
  return cheerio.load(html || '');
}

export function sameOrigin(baseUrl: string, candidate: string): boolean {
  try {
    return new URL(candidate, baseUrl).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

export function extractScriptUrls(html: string, baseUrl: string): string[] {
  const $ = loadHtml(html);
  const urls: string[] = [];
  $('script[src]').each((_, el) => {
    const src = $(el).attr('src');
    if (!src) return;
    try {
      const absolute = new URL(src, baseUrl).toString();
      if (sameOrigin(baseUrl, absolute) && !urls.includes(absolute)) urls.push(absolute);
    } catch {
      /* ignore bad URLs */
    }
  });
  return urls.slice(0, 8);
}

export function extractInlineScripts(html: string): string[] {
  const $ = loadHtml(html);
  const scripts: string[] = [];
  $('script:not([src])').each((_, el) => {
    const text = $(el).html() || '';
    if (text.trim()) scripts.push(text);
  });
  return scripts;
}

export function jsonLdBlocks(html: string): unknown[] {
  const $ = loadHtml(html);
  const out: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html() || '';
    try {
      out.push(JSON.parse(raw));
    } catch {
      out.push({ __invalid: true, raw: raw.slice(0, 200) });
    }
  });
  return out;
}
