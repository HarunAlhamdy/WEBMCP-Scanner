import React, { useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, ExternalLink, ShieldCheck, FileText, Code, Database, Globe, Zap, Eye, Search, Tag, Download, Printer, FileCode, Link as LinkIcon, Bot, BookOpen, Layers, ShieldAlert, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';

interface CheckResult {
  id: string;
  name: string;
  description: string;
  status: 'pass' | 'fail' | 'warn';
  score: number;
  details?: string;
  explanation?: string;
  recommendation?: string;
}

interface BrokenLinkInfo {
  url: string;
  sourcePage: string;
  status: number | 'error';
}

interface InternalPageScan {
  url: string;
  metaScore: number;
  semanticScore: number;
  metaDetails: string;
  semanticDetails: string;
}

interface SiteHealth {
  totalPagesScanned: number;
  totalBrokenLinks: number;
  pagesWithIssues: string[];
  scannedPageUrls?: string[];
  brokenLinksDetail?: BrokenLinkInfo[];
  internalPageScans?: InternalPageScan[];
}

interface SmartRecommendation {
  checkId: string;
  section: string;
  issue: string;
  suggestedFix: string;
  priority: 'high' | 'medium' | 'low';
  validated?: boolean;
  validationNotes?: string[];
}

interface SmartMeta {
  status: 'ok' | 'no_api_key' | 'no_failing_checks' | 'empty_text' | 'invalid_json' | 'no_valid_items' | 'gemini_error' | 'timeout';
  detail?: string;
  durationMs?: number;
}

interface ScanResponse {
  url: string;
  totalScore: number;
  checks: CheckResult[];
  summary: string;
  agentView: string;
  tokenEstimate: number;
  siteHealth?: SiteHealth;
  smartRecommendations?: SmartRecommendation[];
  smartMeta?: SmartMeta;
  pillars?: {
    webmcp?: { score: number; summary: string; status: string; name: string };
    mcp?: { score: number; summary: string; status: string; name: string };
    aiSeo?: { score: number; summary: string; status: string; name: string };
  };
  runtime?: { ran: boolean; reason: string; tools?: { name: string }[]; engine?: string };
  safety?: { status: string; findings?: { severity: string; message: string; toolName?: string }[] };
  privacy?: { localOnly: boolean; aiUsed: boolean; disclosure: string };
}

interface ResultsDashboardProps {
  data: ScanResponse;
}

function StatusIcon({ status }: { status: 'pass' | 'fail' | 'warn' }) {
  if (status === 'pass') return <CheckCircle className="w-5 h-5 text-[#307351]" />;
  if (status === 'fail') return <XCircle className="w-5 h-5 text-red-500" />;
  return <AlertTriangle className="w-5 h-5 text-amber-500" />;
}

function getIconForCheck(id: string) {
  switch (id) {
    case 'security': return <ShieldCheck className="w-5 h-5" />;
    case 'robots': return <Globe className="w-5 h-5" />;
    case 'llms-txt': return <FileText className="w-5 h-5" />;
    case 'semantic-html': return <Code className="w-5 h-5" />;
    case 'structured-data': return <Database className="w-5 h-5" />;
    case 'mcp-manifest': return <ExternalLink className="w-5 h-5" />;
    case 'performance': return <Zap className="w-5 h-5" />;
    case 'accessibility': return <Eye className="w-5 h-5" />;
    case 'ai-seo': return <Search className="w-5 h-5" />;
    case 'meta-tags': return <Tag className="w-5 h-5" />;
    case 'content-density': return <FileCode className="w-5 h-5" />;
    case 'link-health': return <LinkIcon className="w-5 h-5" />;
    case 'readability': return <BookOpen className="w-5 h-5" />;
    default: return <CheckCircle className="w-5 h-5" />;
  }
}

type RecLink = { label: string; url: string };

function getRecommendations(checks: CheckResult[], siteHealth?: SiteHealth) {
  const recommendations: { title: string; description: string; code?: string; links?: RecLink[] }[] = [];

  // Advanced Scan Recommendations
  if (siteHealth) {
    if (siteHealth.totalBrokenLinks > 0) {
      recommendations.push({
        title: 'Fix Site-Wide Broken Links',
        description: `Found ${siteHealth.totalBrokenLinks} broken links across ${siteHealth.totalPagesScanned} scanned pages. Broken links trap AI crawlers and waste crawl budget. Fix or remove them, or return 410 for permanently removed pages.`,
        links: [
          { label: 'HTTP status codes (410 Gone)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/410' },
          { label: 'Link checker tools', url: 'https://www.google.com/search?q=broken+link+checker+tool' },
        ],
      });
    }
    if (siteHealth.pagesWithIssues.length > 0) {
      recommendations.push({
        title: 'Review AI Blocking Rules',
        description: `${siteHealth.pagesWithIssues.length} pages are explicitly blocked from AI agents via meta tags (noindex/noai). Ensure this is intentional. If you want AI visibility, remove noai and noimageai.`,
        links: [
          { label: 'Robots meta tag', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/meta/name/robots' },
          { label: 'OpenAI crawler guidance', url: 'https://platform.openai.com/docs/gptbot' },
        ],
      });
    }
  }

  const failedOrWarned = checks.filter(c => c.status !== 'pass');

  // If everything passed
  if (failedOrWarned.length === 0 && (!siteHealth || (siteHealth.totalBrokenLinks === 0 && siteHealth.pagesWithIssues.length === 0))) {
    recommendations.push({
      title: 'Maintain Excellence',
      description: 'Your site is fully optimized! Keep monitoring your performance and update your llms.txt as your content changes.',
      links: [{ label: 'llms.txt spec', url: 'https://llmstxt.org/' }],
    });
    return recommendations;
  }

  // Specific advice based on ID
  failedOrWarned.forEach(check => {
    switch (check.id) {
      case 'llms-txt':
        recommendations.push({
          title: 'Add /llms.txt',
          description: 'Create a markdown file at /llms.txt that provides a concise summary of your website for AI agents. Include links to key pages and API documentation. Use plain text or markdown.',
          links: [
            { label: 'llms.txt spec & format', url: 'https://llmstxt.org/' },
            { label: 'llms.txt examples', url: 'https://github.com/llmstxt/llmstxt.org/tree/main/examples' },
          ],
        });
        break;
      case 'mcp-manifest':
        recommendations.push({
          title: 'Add a server-side MCP manifest only if a server exists',
          description: 'Publish `/.well-known/mcp.json` or a `<link rel="mcp">` tag only when an MCP server or agent workflow can answer tool calls. This file does not replace browser WebMCP (`document.modelContext` or `toolname` forms).',
          links: [
            { label: 'WebMCP spec (GitHub)', url: 'https://github.com/webmachinelearning/webmcp' },
            { label: 'MCP protocol overview', url: 'https://modelcontextprotocol.io/' },
          ],
        });
        break;
      case 'semantic-html':
        recommendations.push({
          title: 'Improve Semantic Structure',
          description: 'Use <main> for primary content, <nav> for menus, and <article> for independent content. Ensure exactly one <h1> per page. This helps AI agents find content and skip boilerplate.',
          links: [
            { label: 'HTML semantic elements (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Semantics#semantics_in_html' },
            { label: '<main> element', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/main' },
            { label: '<article> element', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/article' },
          ],
        });
        break;
      case 'structured-data':
        recommendations.push({
          title: 'Add Structured Data',
          description: 'Implement JSON-LD schema markup. For AI, prioritize Organization, WebSite, Article, FAQPage, or Dataset schemas. Valid @context and @type are required.',
          code: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Your Site",
  "url": "https://yoursite.com"
}
</script>`,
          links: [
            { label: 'Schema.org', url: 'https://schema.org/' },
            { label: 'Google structured data guide', url: 'https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data' },
            { label: 'JSON-LD playground', url: 'https://validator.schema.org/' },
          ],
        });
        break;
      case 'robots':
        recommendations.push({
          title: 'Update robots.txt',
          description: 'Create or update /robots.txt. Do not block AI crawlers (GPTBot, ClaudeBot, PerplexityBot) unless necessary. Use Allow: / to explicitly permit crawling.',
          links: [
            { label: 'robots.txt spec', url: 'https://www.robotstxt.org/robotstxt.html' },
            { label: 'Google crawler directives', url: 'https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt' },
          ],
        });
        break;
      case 'ai-seo':
        recommendations.push({
          title: 'AI SEO',
          description: check.recommendation ?? 'Create /sitemap.xml so crawlers can discover pages. Add <meta name="description" content="..."> (50+ chars) on each page for AI context.',
          links: [
            { label: 'Sitemaps.org protocol', url: 'https://www.sitemaps.org/protocol.html' },
            { label: 'Meta description (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/meta/name/description' },
          ],
        });
        break;
      case 'performance':
        recommendations.push({
          title: 'Optimize Performance',
          description: 'Your server response time is slow. AI agents have strict timeouts. Improve TTFB with caching, CDNs, and optimized backend queries.',
          links: [
            { label: 'Web Vitals & TTFB', url: 'https://web.dev/ttfb/' },
            { label: 'Caching strategies', url: 'https://web.dev/http-cache/' },
          ],
        });
        break;
      case 'accessibility':
        recommendations.push({
          title: 'Fix Accessibility',
          description: check.recommendation ?? 'Add <meta name="viewport" content="width=device-width"> and descriptive alt text to images. AI agents use the accessibility tree to understand your page.',
          links: [
            { label: 'Viewport meta tag (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag' },
            { label: 'Alt text best practices', url: 'https://www.w3.org/WAI/tutorials/images/decision-tree/' },
          ],
        });
        break;
      case 'security':
        recommendations.push({
          title: 'Enforce HTTPS',
          description: 'Serve your site over HTTPS. AI agents and users expect secure connections. HTTP is deprecated for production.',
          links: [
            { label: "Let's Encrypt (free SSL)", url: 'https://letsencrypt.org/' },
            { label: 'Why HTTPS matters', url: 'https://web.dev/why-https-matters/' },
          ],
        });
        break;
      case 'meta-tags':
        recommendations.push({
          title: 'Fix Meta Tags',
          description: 'Use <meta name="robots" content="index, follow"> to allow AI crawlers. Avoid noai and noimageai unless you have a specific reason to block.',
          links: [
            { label: 'Robots meta tag (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/meta/name/robots' },
            { label: 'OpenAI GPTBot', url: 'https://platform.openai.com/docs/gptbot' },
          ],
        });
        break;
      case 'content-density':
        recommendations.push({
          title: 'Improve Content Density',
          description: check.recommendation ?? 'Low text-to-HTML ratio wastes tokens. Use SSR or prerendering, and reduce unnecessary markup and scripts.',
          links: [
            { label: 'Next.js SSR', url: 'https://nextjs.org/docs/pages/building-your-application/rendering/server-side-rendering' },
            { label: 'Nuxt SSR', url: 'https://nuxt.com/docs/guide/concepts/rendering' },
          ],
        });
        break;
      case 'link-health':
        recommendations.push({
          title: 'Fix Broken Links',
          description: 'Broken internal links trap AI crawlers. Fix hrefs, add redirects, or return 410 Gone for removed pages.',
          links: [
            { label: 'HTTP 410 Gone (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/410' },
          ],
        });
        break;
      case 'readability':
        recommendations.push({
          title: 'Optimize Readability for AI',
          description: 'Aim for 10–25 words per sentence. Long or fragmented sentences reduce AI context retention and waste tokens.',
          links: [
            { label: 'Plain language guidelines', url: 'https://www.plainlanguage.gov/guidelines/concise/' },
          ],
        });
        break;
    }
  });

  return recommendations;
}

function generatePlainTextReport(data: ScanResponse, recommendations: { title: string; description: string; code?: string; links?: RecLink[] }[]): string {
  const date = new Date().toLocaleString();
  const line = '='.repeat(60);
  const dash = '-'.repeat(60);

  let txt = `WebMCP Scan Report
${line}

Target URL:  ${data.url}
Date:        ${date}
Total Score: ${data.totalScore}/100
Summary:     ${data.summary}

${dash}
DETAILED CHECKS
${dash}

`;

  data.checks.forEach(check => {
    const statusIcon = check.status === 'pass' ? '[PASS]' : check.status === 'warn' ? '[WARN]' : '[FAIL]';
    txt += `${statusIcon} ${check.name}
    Score:         ${check.score} points
    Status:        ${check.status.toUpperCase()}
    Description:   ${check.description}
    Details:       ${check.details || 'N/A'}
${check.explanation ? `    Explanation:  ${check.explanation}\n` : ''}${check.recommendation ? `    Recommendation: ${check.recommendation}\n` : ''}
`;
  });

  if (data.siteHealth) {
    txt += `${dash}
ADVANCED SITE HEALTH
${dash}

    Pages Scanned:  ${data.siteHealth.totalPagesScanned}
    Broken Links:   ${data.siteHealth.totalBrokenLinks}
    Blocked Pages:  ${data.siteHealth.pagesWithIssues.length}

`;
    if (data.siteHealth.scannedPageUrls?.length) {
      txt += `Pages Checked:
${data.siteHealth.scannedPageUrls.map(p => `    - ${p}`).join('\n')}

`;
    }
    if (data.siteHealth.brokenLinksDetail?.length) {
      txt += `Broken Links:
${data.siteHealth.brokenLinksDetail.map(b => `    - ${b.url} (from ${b.sourcePage}, ${b.status === 'error' ? 'error' : `HTTP ${b.status}`})`).join('\n')}

`;
    }
    if (data.siteHealth.pagesWithIssues.length > 0) {
      txt += `Blocked Pages List:
${data.siteHealth.pagesWithIssues.map(p => `    - ${p}`).join('\n')}

`;
    }
  }

  if (recommendations.length > 0) {
    txt += `${dash}
RECOMMENDATIONS FOR IMPROVEMENT
${dash}

`;
    recommendations.forEach((rec, index) => {
      txt += `${index + 1}. ${rec.title}
    ${rec.description.split('\n').join('\n    ')}

`;
      if (rec.links?.length) {
        txt += `    Learn more:\n${rec.links.map(l => `    - ${l.label}: ${l.url}`).join('\n')}\n\n`;
      }
      if (rec.code) {
        txt += `    Code example:
${rec.code.split('\n').map(l => '    ' + l).join('\n')}

`;
      }
    });
  }

  txt += `${dash}
Generated by WebMCP Scanner - thehiflex.com
`;

  return txt;
}

function SiteHealthOverview({ health }: { health: SiteHealth }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-zinc-50 rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-zinc-200 mb-6 sm:mb-8 animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-center gap-2 mb-4">
        <Zap className="w-5 h-5 text-purple-600 fill-purple-600" />
        <h3 className="font-semibold text-zinc-900">Advanced Site Health</h3>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Pages Scanned */}
        <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl border border-zinc-200 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-zinc-500 font-medium">Pages Scanned</p>
            <p className="text-2xl font-bold text-zinc-900">{health.totalPagesScanned}</p>
          </div>
        </div>

        {/* Broken Links */}
        <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl border border-zinc-200 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className={clsx("p-3 rounded-lg", health.totalBrokenLinks > 0 ? "bg-red-50 text-red-600" : "bg-[#307351]/10 text-[#307351]")}>
            <LinkIcon className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-zinc-500 font-medium">Broken Links</p>
            <p className={clsx("text-2xl font-bold", health.totalBrokenLinks > 0 ? "text-red-600" : "text-zinc-900")}>
              {health.totalBrokenLinks}
            </p>
          </div>
        </div>

        {/* Blocked Pages */}
        <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl border border-zinc-200 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className={clsx("p-3 rounded-lg", health.pagesWithIssues.length > 0 ? "bg-amber-50 text-amber-600" : "bg-[#307351]/10 text-[#307351]")}>
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-zinc-500 font-medium">Blocked Pages</p>
            <p className={clsx("text-2xl font-bold", health.pagesWithIssues.length > 0 ? "text-amber-600" : "text-zinc-900")}>
              {health.pagesWithIssues.length}
            </p>
          </div>
        </div>
      </div>

      {/* Pages Scanned (which URLs were checked) */}
      {(health.scannedPageUrls?.length ?? 0) > 0 && (
        <div className="mt-4">
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-2 text-sm font-medium text-zinc-700 hover:text-zinc-800 transition-colors w-full justify-between bg-zinc-100 p-3 rounded-lg border border-zinc-200"
          >
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4" />
              View {health.scannedPageUrls!.length} Pages Scanned
            </span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          
          {isExpanded && (
            <div className="mt-2 space-y-2">
              <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden animate-in slide-in-from-top-2 fade-in">
                <p className="px-4 py-2 text-xs font-medium text-zinc-500 bg-zinc-50 border-b border-zinc-100">Internal pages checked in this scan:</p>
                <ul className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
                  {health.scannedPageUrls!.map((pageUrl, i) => (
                    <li key={i} className="px-4 py-3 text-sm text-zinc-600 font-mono break-all hover:bg-zinc-50">
                      {pageUrl}
                    </li>
                  ))}
                </ul>
              </div>
              {health.internalPageScans && health.internalPageScans.length > 0 && (
                <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
                  <p className="px-4 py-2 text-xs font-medium text-zinc-600 bg-zinc-50 border-b border-zinc-100">Per-page compliance (meta tags + semantic HTML):</p>
                  <ul className="divide-y divide-zinc-100 max-h-48 overflow-y-auto">
                    {health.internalPageScans.map((scan, i) => (
                      <li key={i} className="px-4 py-3 text-sm hover:bg-zinc-50">
                        <span className="font-mono break-all text-zinc-700">{scan.url}</span>
                        <span className="text-zinc-500 text-xs block mt-1">
                          Meta: {scan.metaScore}/5 — Semantic: {scan.semanticScore}/10
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {health.brokenLinksDetail && health.brokenLinksDetail.length > 0 && (
                <div className="bg-white border border-red-200 rounded-lg overflow-hidden">
                  <p className="px-4 py-2 text-xs font-medium text-red-700 bg-red-50 border-b border-red-100">Broken links found:</p>
                  <ul className="divide-y divide-zinc-100 max-h-48 overflow-y-auto">
                    {health.brokenLinksDetail.map((bl, i) => (
                      <li key={i} className="px-4 py-2 text-sm hover:bg-zinc-50">
                        <span className="text-red-600 font-mono break-all">{bl.url}</span>
                        <span className="text-zinc-500 text-xs block mt-0.5">from {bl.sourcePage} — {bl.status === 'error' ? 'Connection failed' : `HTTP ${bl.status}`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {health.pagesWithIssues.length > 0 && (
                <div className="bg-white border border-amber-200 rounded-lg overflow-hidden">
                  <p className="px-4 py-2 text-xs font-medium text-amber-700 bg-amber-50 border-b border-amber-100">Blocked pages (noindex/noai):</p>
                  <ul className="divide-y divide-zinc-100 max-h-40 overflow-y-auto">
                    {health.pagesWithIssues.map((page, i) => (
                      <li key={i} className="px-4 py-3 text-sm text-zinc-600 font-mono break-all hover:bg-zinc-50">
                        {page}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Blocked Pages List (when no scannedPageUrls - backward compat) */}
      {health.pagesWithIssues.length > 0 && !health.scannedPageUrls?.length && (
        <div className="mt-4">
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-2 text-sm font-medium text-amber-700 hover:text-amber-800 transition-colors w-full justify-between bg-amber-50 p-3 rounded-lg border border-amber-100"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              View {health.pagesWithIssues.length} Blocked Pages
            </span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          
          {isExpanded && (
            <div className="mt-2 bg-white border border-amber-200 rounded-lg overflow-hidden animate-in slide-in-from-top-2 fade-in">
              <ul className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
                {health.pagesWithIssues.map((page, i) => (
                  <li key={i} className="px-4 py-3 text-sm text-zinc-600 font-mono break-all hover:bg-zinc-50">
                    {page}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ResultsDashboard({ data }: ResultsDashboardProps) {
  const [activeTab, setActiveTab] = useState<'results' | 'agent-view'>('results');

  const scoreColor = 
    data.totalScore >= 90 ? 'text-[#307351]' :
    data.totalScore >= 70 ? 'text-blue-500' :
    data.totalScore >= 50 ? 'text-amber-500' : 'text-red-500';

  const recommendations = getRecommendations(data.checks, data.siteHealth);

  const handleDownloadReport = () => {
    const reportContent = generatePlainTextReport(data, recommendations);
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webmcp-scan-report-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 px-0 sm:px-0">
      
      {/* Score Card */}
      <div className="bg-white rounded-xl sm:rounded-2xl p-5 sm:p-8 shadow-sm border border-zinc-200 text-center relative print:shadow-none print:border-none">
        <h2 className="text-zinc-500 uppercase tracking-wider text-xs sm:text-sm font-semibold mb-2">WebMCP Readiness Score</h2>
        <div className={clsx("text-5xl sm:text-6xl md:text-7xl font-bold tracking-tighter mb-3 sm:mb-4", scoreColor)}>
          {data.totalScore}
        </div>
        <div className="flex flex-col items-center gap-2 mb-3 sm:mb-4">
          <p className="text-base sm:text-xl font-medium text-zinc-900">{data.summary}</p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-1 sm:gap-2">
            <p className="text-zinc-500 text-xs sm:text-sm break-all text-center max-w-full">{data.url}</p>
            {data.siteHealth && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                Advanced Scan Active
              </span>
            )}
          </div>
        </div>
        
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-zinc-100 rounded-full text-xs font-medium text-zinc-600 border border-zinc-200">
          <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
          Est. Cost: ~{data.tokenEstimate?.toLocaleString() || 0} tokens
        </div>
      </div>

      {data.pillars && (
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ['webmcp', data.pillars.webmcp],
            ['mcp', data.pillars.mcp],
            ['aiSeo', data.pillars.aiSeo],
          ] as const).map(([key, pillar]) => (
            <div key={key} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wide text-zinc-500 font-semibold">{pillar?.name || key}</p>
              <p className="text-3xl font-bold text-zinc-900 mt-1">{pillar?.score ?? '—'}</p>
              <p className="text-xs text-zinc-600 mt-2 leading-relaxed">{pillar?.summary}</p>
            </div>
          ))}
        </div>
      )}

      {data.runtime && (
        <div className={clsx('rounded-xl border p-4 text-sm', data.runtime.ran ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900')}>
          <p className="font-semibold">{data.runtime.ran ? 'Live Chromium runtime ran' : 'Live Chromium runtime did not run'}</p>
          <p className="mt-1">{data.runtime.reason}</p>
        </div>
      )}

      {data.safety && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="font-semibold text-zinc-900">Safety audit: {data.safety.status}</p>
          {(data.safety.findings?.length ?? 0) > 0 ? (
            <ul className="mt-2 list-disc pl-5 text-sm text-zinc-600 space-y-1">
              {data.safety.findings!.slice(0, 6).map((finding, i) => (
                <li key={i}>{finding.toolName ? `${finding.toolName}: ` : ''}{finding.message}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-zinc-600">No prompt-injection patterns or missing safety hints were found on discovered tools.</p>
          )}
        </div>
      )}

      {data.privacy && (
        <p className="text-xs text-zinc-500 text-center">{data.privacy.disclosure}</p>
      )}

      {/* Advanced Site Health Overview */}
      {data.siteHealth && <SiteHealthOverview health={data.siteHealth} />}

      {/* Tabs */}
      <div className="flex flex-wrap justify-center gap-2 sm:gap-4 print:hidden">
        <button
          onClick={() => setActiveTab('results')}
          className={clsx(
            "px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium transition-colors",
            activeTab === 'results' ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
          )}
        >
          Scan Results
        </button>
        <button
          onClick={() => setActiveTab('agent-view')}
          className={clsx(
            "px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-medium transition-colors flex items-center gap-2",
            activeTab === 'agent-view' ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
          )}
        >
          <Bot className="w-4 h-4" />
          Agent Vision
        </button>
      </div>

      {activeTab === 'results' ? (
        <>
          {/* Detailed Checks */}
          <div className="grid gap-4 print:block print:space-y-4">
            {data.checks.map((check) => (
              <div 
                key={check.id}
                className="group bg-white rounded-lg sm:rounded-xl p-4 sm:p-6 shadow-sm border border-zinc-200 hover:border-zinc-300 transition-all print:shadow-none print:border-b print:border-zinc-200 print:rounded-none print:p-4 print:break-inside-avoid"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                    <div className={clsx(
                      "p-2 rounded-lg print:hidden",
                      check.status === 'pass' ? "bg-[#307351]/10 text-[#307351]" :
                      check.status === 'warn' ? "bg-amber-50 text-amber-600" :
                      "bg-red-50 text-red-600"
                    )}>
                      {getIconForCheck(check.id)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-zinc-900 flex flex-wrap items-center gap-2">
                        {check.name}
                        <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-500 print:border print:border-zinc-300">
                          +{check.score} pts
                        </span>
                      </h3>
                      <p className="text-sm text-zinc-500 mt-1">{check.description}</p>
                      {check.explanation && (
                        <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{check.explanation}</p>
                      )}
                      {check.details && (
                        <div className="mt-3 text-xs sm:text-sm bg-zinc-50 p-3 rounded-md font-mono text-zinc-600 border border-zinc-100 print:bg-white print:border-zinc-200 print:text-xs whitespace-pre-wrap overflow-x-auto">
                          {check.details}
                        </div>
                      )}
                      {check.recommendation && (
                        <div className="mt-3 p-3 rounded-md border-l-4 border-[#307351]/50 bg-[#307351]/5">
                          <p className="text-xs font-semibold text-zinc-700 uppercase tracking-wide mb-1">Recommendation</p>
                          <p className="text-sm text-zinc-700 leading-relaxed">{check.recommendation}</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-shrink-0 sm:self-start">
                    <StatusIcon status={check.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* AI-Powered Improvements (SMART scan) */}
          {data.smartRecommendations && data.smartRecommendations.length > 0 && (
            <div className="bg-gradient-to-br from-purple-50 to-amber-50 rounded-xl sm:rounded-2xl p-4 sm:p-8 border border-purple-200/60 mb-6 sm:mb-8 print:bg-white print:border-zinc-200">
              <h3 className="font-semibold text-zinc-900 mb-4 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                AI-Powered Improvements
              </h3>
              <ul className="space-y-4 sm:space-y-5 text-xs sm:text-sm">
                {data.smartRecommendations.map((rec, i) => (
                  <li key={i} className="flex flex-col gap-2 p-3 sm:p-4 bg-white/80 rounded-lg border border-purple-100 shadow-sm print:break-inside-avoid">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-zinc-900">{rec.checkId}</span>
                      <span className="text-zinc-500">•</span>
                      <span className="text-zinc-600">{rec.section}</span>
                      <span
                        className={clsx(
                          "text-[10px] sm:text-xs px-2 py-0.5 rounded font-medium",
                          rec.priority === 'high' && "bg-red-100 text-red-700",
                          rec.priority === 'medium' && "bg-amber-100 text-amber-700",
                          rec.priority === 'low' && "bg-zinc-200 text-zinc-600"
                        )}
                      >
                        {rec.priority}
                      </span>
                    </div>
                    <p className="text-zinc-600">{rec.issue}</p>
                    <pre className="bg-zinc-100 p-3 rounded-md text-[10px] sm:text-xs font-mono overflow-x-auto border border-zinc-200 text-zinc-700 whitespace-pre-wrap">
                      {rec.suggestedFix}
                    </pre>
                    {rec.validationNotes && rec.validationNotes.length > 0 && (
                      <p className="text-xs text-amber-700">Schema check: {rec.validationNotes.join(' ')}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.smartRecommendations && data.smartRecommendations.length === 0 && data.smartMeta && (
            <div className="bg-amber-50 rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-amber-200 mb-6 sm:mb-8 print:bg-white print:border-zinc-200">
              <h3 className="font-semibold text-zinc-900 mb-2 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-600" />
                AI Recommendations Unavailable
              </h3>
              <p className="text-sm text-zinc-700">
                Reason: <span className="font-mono">{data.smartMeta.status}</span>
                {typeof data.smartMeta.durationMs === 'number' ? ` (${data.smartMeta.durationMs}ms)` : ''}
              </p>
              {data.smartMeta.detail && (
                <p className="mt-2 text-xs text-zinc-600 font-mono whitespace-pre-wrap break-all">
                  {data.smartMeta.detail}
                </p>
              )}
            </div>
          )}

          {/* Recommendations */}
          <div className="bg-zinc-50 rounded-xl sm:rounded-2xl p-4 sm:p-8 border border-zinc-200 print:bg-white print:border-none">
            <h3 className="font-semibold text-zinc-900 mb-4">How to Improve</h3>
            <ul className="space-y-3 sm:space-y-4 text-xs sm:text-sm text-zinc-600">
              {recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2 print:break-inside-avoid">
                  <div className="mt-1 min-w-4 h-4 rounded-full bg-[#307351]/20 flex items-center justify-center print:hidden">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#307351]"></div>
                  </div>
                  <div className="w-full">
                    <span className="font-bold text-zinc-900 block mb-0.5">{rec.title}</span>
                    <span className="leading-relaxed block mb-2">{rec.description}</span>
                    {rec.links && rec.links.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {rec.links.map((link, j) => (
                          <a
                            key={j}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#307351] hover:text-[#307351]/80 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                    {rec.code && (
                      <pre className="bg-zinc-100 p-3 rounded-md text-[10px] sm:text-xs font-mono overflow-x-auto border border-zinc-200 text-zinc-700 print:bg-white print:border-zinc-300 print:whitespace-pre-wrap -mx-1 sm:mx-0">
                        {rec.code}
                      </pre>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        /* Agent Vision Tab */
        <div className="bg-zinc-900 rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-zinc-800 text-zinc-300 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-[#957fef]" />
              What AI Agents See
            </h3>
            <span className="text-xs bg-zinc-800 px-2 py-1 rounded text-zinc-400 border border-zinc-700">
              Raw Text Content
            </span>
          </div>
          <p className="text-sm text-zinc-400 mb-4">
            This is the raw text content extracted from your page after stripping HTML tags, scripts, and styles. 
            If this looks sparse or missing key information, your content might be hidden behind JavaScript or complex DOM structures.
          </p>
          <div className="bg-[#1c110a] rounded-lg p-3 sm:p-4 border border-zinc-800 font-mono text-[10px] sm:text-xs leading-relaxed overflow-auto max-h-[300px] sm:max-h-[500px] whitespace-pre-wrap text-[#e5e5e5]/80">
            {data.agentView || "No text content extracted."}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 pt-6 sm:pt-8 pb-8 sm:pb-12 print:hidden">
        <button
          onClick={() => window.print()}
          className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-white text-zinc-900 border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors font-medium shadow-sm hover:shadow-md text-sm sm:text-base"
        >
          <Printer className="w-4 h-4 sm:w-5 sm:h-5" />
          Print Report
        </button>

        <button
          onClick={handleDownloadReport}
          className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors font-medium shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 active:translate-y-0 text-sm sm:text-base"
        >
          <Download className="w-4 h-4 sm:w-5 sm:h-5" />
          Download Report
        </button>
      </div>
    </div>
  );
}
