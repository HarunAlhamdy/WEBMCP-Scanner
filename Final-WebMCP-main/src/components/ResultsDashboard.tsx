import React, { useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, ExternalLink, ShieldCheck, FileText, Code, Database, Globe, Zap, Eye, Search, Tag, Download, Printer, FileCode, Link as LinkIcon, Bot, BookOpen, Layers, ShieldAlert, ChevronDown, ChevronUp } from 'lucide-react';
import { clsx } from 'clsx';

interface CheckResult {
  id: string;
  name: string;
  description: string;
  status: 'pass' | 'fail' | 'warn';
  score: number;
  details?: string;
}

interface SiteHealth {
  totalPagesScanned: number;
  totalBrokenLinks: number;
  pagesWithIssues: string[];
}

interface ScanResponse {
  url: string;
  totalScore: number;
  checks: CheckResult[];
  summary: string;
  agentView: string;
  tokenEstimate: number;
  siteHealth?: SiteHealth;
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

function getRecommendations(checks: CheckResult[], siteHealth?: SiteHealth) {
  const recommendations: { title: string; description: string; code?: string }[] = [];

  // Advanced Scan Recommendations
  if (siteHealth) {
    if (siteHealth.totalBrokenLinks > 0) {
      recommendations.push({
        title: 'Fix Site-Wide Broken Links',
        description: `Found ${siteHealth.totalBrokenLinks} broken links across ${siteHealth.totalPagesScanned} scanned pages. Broken links trap AI crawlers and waste crawl budget.`
      });
    }
    if (siteHealth.pagesWithIssues.length > 0) {
      recommendations.push({
        title: 'Review AI Blocking Rules',
        description: `${siteHealth.pagesWithIssues.length} pages are explicitly blocked from AI agents via meta tags (noindex/noai). Ensure this is intentional.`
      });
    }
  }

  const failedOrWarned = checks.filter(c => c.status !== 'pass');
  
  // If everything passed
  if (failedOrWarned.length === 0 && (!siteHealth || (siteHealth.totalBrokenLinks === 0 && siteHealth.pagesWithIssues.length === 0))) {
    recommendations.push({
      title: 'Maintain Excellence',
      description: 'Your site is fully optimized! Keep monitoring your performance and update your llms.txt as your content changes.'
    });
    return recommendations;
  }

  // Specific advice based on ID
  failedOrWarned.forEach(check => {
    switch (check.id) {
      case 'llms-txt':
        recommendations.push({
          title: 'Add /llms.txt',
          description: 'Create a markdown file at /llms.txt that provides a concise summary of your website for AI agents. Include links to key pages and API documentation.'
        });
        break;
      case 'mcp-manifest':
        recommendations.push({
          title: 'Implement WebMCP Manifest',
          description: 'Add a `/.well-known/mcp.json` file or a `<link rel="mcp">` tag. This tells AI agents how to connect to your Model Context Protocol server.'
        });
        break;
      case 'semantic-html':
        recommendations.push({
          title: 'Improve Semantic Structure',
          description: 'Use <main> for primary content, <nav> for menus, and <article> for independent content. Ensure you have exactly one <h1> tag per page.'
        });
        break;
      case 'structured-data':
        recommendations.push({
          title: 'Add Structured Data',
          description: 'Implement JSON-LD schema markup. For AI, prioritize "Dataset", "APIReference", or "TechArticle" schemas to help agents understand your data. Here is an example of a Dataset schema:',
          code: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Dataset",
  "name": "Example Dataset",
  "description": "A dataset relevant to AI training.",
  "license": "https://creativecommons.org/publicdomain/zero/1.0/"
}
</script>`
        });
        break;
      case 'robots':
        recommendations.push({
          title: 'Update robots.txt',
          description: 'Ensure your robots.txt file does not block AI crawlers (like GPTBot or CCBot) and, if possible, explicitly allow them.'
        });
        break;
      case 'ai-seo':
        const hasManifest = check.details?.includes('Found /.well-known/ai-plugin.json');
        const hasAiSitemap = check.details?.includes('Found /ai-sitemap.xml');

        if (!hasManifest) {
          recommendations.push({
            title: 'Add AI Plugin Manifest',
            description: 'Create a `/.well-known/ai-plugin.json` file. This tells AI agents (like ChatGPT) how to interact with your site/API.'
          });
        }

        if (!hasAiSitemap) {
          recommendations.push({
            title: 'Create AI Sitemap',
            description: 'Add an `ai-sitemap.xml` to prioritize high-value content for agents, separate from your standard sitemap.'
          });
        }

        if (hasManifest && hasAiSitemap) {
          recommendations.push({
            title: 'Optimize AI Metadata',
            description: 'Ensure your meta descriptions are descriptive and concise for AI context.'
          });
        }
        break;
      case 'performance':
        recommendations.push({
          title: 'Optimize Performance',
          description: 'Your server response time is slow. AI agents have strict timeouts. Use caching, CDNs, or optimize your backend queries.'
        });
        break;
      case 'accessibility':
        recommendations.push({
          title: 'Fix Accessibility',
          description: 'Agents rely on accessibility trees. Add alt text to images, use proper labels for buttons, and ensure a viewport meta tag exists.'
        });
        break;
      case 'security':
        recommendations.push({
          title: 'Enforce HTTPS',
          description: 'Serve your website over HTTPS. AI agents prioritize secure connections for data integrity.'
        });
        break;
      case 'meta-tags':
        recommendations.push({
          title: 'Fix Meta Tags',
          description: 'Ensure your `robots` meta tag uses `index`. Avoid `noai` and `noimageai` unless strictly necessary. Consider using the `gptbot` meta tag for explicit permission.'
        });
        break;
      case 'content-density':
        if (check.details?.includes('Client-Side Rendering (CSR) Detected')) {
          recommendations.push({
            title: 'Implement Server-Side Rendering (SSR)',
            description: 'Your site appears to rely heavily on Client-Side Rendering. Many AI agents cannot execute JavaScript and see an empty page. Use SSR (Next.js, Nuxt) or Prerendering to serve static HTML.'
          });
        } else {
          recommendations.push({
            title: 'Improve Content Density',
            description: 'Your page has a low text-to-code ratio. AI agents waste tokens parsing HTML bloat. Consider Server-Side Rendering (SSR) or reducing JavaScript reliance.'
          });
        }
        break;
      case 'link-health':
        recommendations.push({
          title: 'Fix Broken Links',
          description: 'Some internal links on your page are broken. This traps AI agents and wastes their crawl budget. Ensure all links return a 200 OK status.'
        });
        break;
      case 'readability':
        recommendations.push({
          title: 'Optimize Readability for AI',
          description: 'Your content sentence structure is either too complex or too fragmented. Aim for clear, concise sentences (10-25 words) to maximize AI context retention.'
        });
        break;
    }
  });

  return recommendations;
}

function generatePlainTextReport(data: ScanResponse, recommendations: { title: string; description: string; code?: string }[]): string {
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
    Score:       ${check.score} points
    Status:      ${check.status.toUpperCase()}
    Description: ${check.description}
    Details:     ${check.details || 'N/A'}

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

      {/* Blocked Pages List */}
      {health.pagesWithIssues.length > 0 && (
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
                      {check.details && (
                        <div className="mt-3 text-xs sm:text-sm bg-zinc-50 p-3 rounded-md font-mono text-zinc-600 border border-zinc-100 print:bg-white print:border-zinc-200 print:text-xs whitespace-pre-wrap overflow-x-auto">
                          {check.details}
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
