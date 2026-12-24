export interface ChangelogEntry {
  version: string;
  date: string;
  changes: { type: 'added' | 'fixed' | 'improved' | 'changed'; text: string }[];
}

export const changelog: ChangelogEntry[] = [
  {
    version: '2.0.0',
    date: 'Dec 24, 2026',
    changes: [
      { type: 'added', text: 'Separate Browser WebMCP, server-side MCP, and AI SEO pillar scores so llms.txt cannot hide missing page tools' },
      { type: 'added', text: 'Optional live Chromium/Playwright runtime scan for SPA hydration, registerTool, and runtime errors' },
      { type: 'added', text: 'Prompt-injection and readOnlyHint/destructiveHint/consequentialHint safety auditing' },
      { type: 'added', text: 'Schema-validated SMART recommendations that avoid inventing files or non-standard properties' },
      { type: 'added', text: 'Local-only / no-AI mode, cross-platform CLI, and GitHub Actions SARIF output' },
    ],
  },
  {
    version: '1.5.4',
    date: 'Mar 3, 2026',
    changes: [
      { type: 'changed', text: 'SMART scan AI recommendations now use Vertex AI (Gemini 1.5 Flash) instead of Gemini API, with automatic fallback for better reliability' },
      { type: 'improved', text: 'SMART scan completes within 15–20 seconds even when AI is slow; timeout returns results without AI recommendations' },
      { type: 'improved', text: 'When AI recommendations are unavailable, the results page now shows the reason (e.g. timeout, parse error) for transparency' },
      { type: 'added', text: 'Private scan option — don\'t add my site to the leaderboard' },
      { type: 'improved', text: 'Scan requests now have a 55-second timeout so the UI never hangs indefinitely' },
    ],
  },
  {
    version: '1.5.0',
    date: 'Feb 28, 2026',
    changes: [
      { type: 'changed', text: 'Leaderboard now has separate Standard, Advanced, and SMART tabs, and each tab only shows scores from that scan mode' },
      { type: 'improved', text: 'Regular, Advanced, and SMART scans now use distinct weight sets so scores differ meaningfully per mode' },
      { type: 'changed', text: 'Leaderboard rankings were reset to start fresh with cleaner, mode-specific results' },
      { type: 'improved', text: 'Leaderboard now shows Top 20 highest scores (was Top 10)' },
      { type: 'fixed', text: 'Leaderboard deduplication: www vs non-www and example.com/path all merge to one canonical entry per site' },
      { type: 'improved', text: 'All outbound links include UTM params (utm_source=webmcpscan.com) so destination sites see referral traffic' },
      { type: 'improved', text: 'Sponsors marquee: 3 copies for seamless infinite loop without visible cut' },
      { type: 'fixed', text: 'Leaderboard API access is now restricted to approved domains for safer use' },
      { type: 'added', text: 'AI Plugin manifest (/.well-known/ai-plugin.json) and OpenAPI spec for ChatGPT and AI agent discovery' },
      { type: 'added', text: 'Improved AI tool discovery so compatible assistants can detect your WebMCP setup faster' },
      { type: 'changed', text: 'Leaderboard reset and migrated to v2 storage, separating results into Regular, Advanced, and SMART tracks' },
      { type: 'added', text: 'Leaderboard UI now includes type tabs with mode-specific styling and independent Top 20 rankings per scan type' },
      { type: 'fixed', text: 'Advanced scoring mode now follows selected scan mode (advanced/smart), not only presence of auth token' },
    ],
  },
  {
    version: '1.4.5',
    date: 'Feb 28, 2026',
    changes: [
      { type: 'fixed', text: 'AI SEO recommendation: when sitemap+meta both present (score 4), now says "Keep updated" instead of "Add sitemap"' },
      { type: 'fixed', text: 'Accessibility and AI SEO recommendations now use API contextual text (e.g. viewport found → only recommend alt text)' },
      { type: 'improved', text: 'Semantic structure: <main>, <nav aria-label>, exactly one <h1> per page view' },
      { type: 'improved', text: 'Per-view document title and meta description for scan, about, contact, changelog, leaderboard, and What is WebMCP' },
      { type: 'fixed', text: 'AI SEO scoring threshold now aligns with max achievable score, so sitemap+meta can correctly pass' },
      { type: 'fixed', text: 'Accessibility scoring in standard scans now uses a 10-point scale (viewport + image alt coverage)' },
      { type: 'improved', text: 'Added semantic fallback content (main/nav/article/h1 + descriptive copy) in index.html for non-JS crawler readability and content-density checks' },
      { type: 'improved', text: 'Structured data now includes a top-level @type in root JSON-LD block for stronger validator compatibility' },
      { type: 'improved', text: 'SEO: keyword-rich meta titles and descriptions per page (WebMCP scanner, MCP compliance, AI readiness)' },
      { type: 'improved', text: 'Per-view canonical URLs and og:url for correct indexing and social sharing' },
      { type: 'improved', text: 'theme-color meta for mobile, sitemap lastmod updated' },
    ],
  },
  {
    version: '1.4.0',
    date: 'Feb 27, 2026',
    changes: [
      { type: 'added', text: '"What is WebMCP?" pillar page — full explainer covering WebMCP vs MCP, Chrome 146, implementation guide, and FAQ' },
      { type: 'added', text: 'FAQPage JSON-LD schema on the About page for Google FAQ rich results' },
      { type: 'improved', text: 'SEO: optimised title, meta description, Open Graph tags, canonical URL, and JSON-LD structured data in index.html' },
      { type: 'improved', text: 'Sitemap updated with all pages including new /what-is-webmcp route at priority 0.9' },
      { type: 'improved', text: 'llms.txt, robots.txt, and .well-known/webmcp.json updated with richer content for AI crawlers' },
      { type: 'added', text: 'toolname and tooldescription attributes on scanner form for WebMCP declarative agent discovery' },
    ],
  },
  {
    version: '1.3.0',
    date: 'Feb 27, 2026',
    changes: [
      { type: 'added', text: 'Fixed header with logo on the left and nav toggle on the right – stays visible when scrolling' },
      { type: 'added', text: 'Sponsors footer: Veox, Revmatics, BZB Digital, IT\'S GOVERNANCE, Shademont, Ostrich AI – slow horizontal RAF marquee' },
      { type: 'added', text: 'aria-label and data-bio attributes on Harun, Zain, and Portfolio links for WebMCP scanners and accessibility' },
    ],
  },
  {
    version: '1.2.0',
    date: 'Feb 27, 2026',
    changes: [
      { type: 'changed', text: 'Protocol toggle (HTTPS / HTTP / Scan Both) moved above the URL input for easier access' },
      { type: 'added', text: 'Sponsors footer with rotating marquee featuring IT\'S GOVERNANCE, BZB Digital, and Shademont' },
      { type: 'improved', text: 'Slower, smoother sponsor marquee animation' },
    ],
  },
  {
    version: '1.1.0',
    date: 'Feb 26, 2025',
    changes: [
      { type: 'added', text: 'Top 10 Highest Scores leaderboard – displays your best-scoring scans' },
      { type: 'added', text: 'Persistent scan records (URL, score, date) stored locally for leaderboard' },
      { type: 'improved', text: 'Best score per URL – rescans update your entry only when the new score is higher' },
    ],
  },
  {
    version: '1.0.0',
    date: 'Feb 23, 2025',
    changes: [
      { type: 'added', text: 'Initial release of WebMCP Standard Scanner' },
      { type: 'added', text: '12+ compliance checks: WebMCP manifest, llms.txt, robots.txt, semantic HTML, JSON-LD, meta tags' },
      { type: 'added', text: 'AI readiness scoring and weighted overall score' },
      { type: 'added', text: 'Scan history and results dashboard with pass/warn/fail breakdown' },
      { type: 'added', text: 'About, Contact, and Changelog pages' },
    ],
  },
  {
    version: '0.9.0',
    date: 'Feb 20, 2025',
    changes: [
      { type: 'improved', text: 'Faster scan performance for large pages' },
      { type: 'fixed', text: 'Robots.txt parsing for multiple user-agent blocks' },
      { type: 'changed', text: 'Updated rate limit to 10 scans per 15 minutes' },
    ],
  },
  {
    version: '0.8.0',
    date: 'Feb 15, 2025',
    changes: [
      { type: 'added', text: 'Site health check (broken links, page-level issues)' },
      { type: 'added', text: 'Token estimate for agent consumption' },
      { type: 'improved', text: 'Readability and content density scoring' },
    ],
  },
];
