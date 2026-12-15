/**
 * "What is WebMCP?" pillar page — SEO-optimised, semantic HTML for AI + human crawlers.
 */

import React from 'react';
import { withUtmParams } from '../lib/url';

interface WhatIsWebMCPPageProps {
  onScanClick: () => void;
}

export function WhatIsWebMCPPage({ onScanClick }: WhatIsWebMCPPageProps) {
  return (
    <article className="min-h-screen bg-zinc-50/80 text-zinc-900">
      {/* FAQPage JSON-LD specifically for this page's FAQ section */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "What is WebMCP?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "WebMCP (Web Model Context Protocol) is a W3C community standard that enables websites to expose structured tools directly to AI agents through the browser's navigator.modelContext API. Instead of AI agents visually scraping web pages, WebMCP gives them a precise, structured interface — like a remote control for your website. It was jointly developed by Google and Microsoft and entered Chrome DevTrial in Chrome 146."
            }
          },
          {
            "@type": "Question",
            "name": "What is the difference between WebMCP and MCP?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "MCP (Model Context Protocol) is a server-side standard developed by Anthropic that connects AI models to external data sources and APIs. WebMCP is a browser-level extension of this concept — it allows websites to register tools directly inside the browser so that AI agents browsing the web can discover and use them without any server-side setup. WebMCP is declarative and built on web standards; MCP requires building and hosting a separate server."
            }
          },
          {
            "@type": "Question",
            "name": "How do I make my website WebMCP-ready?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "To make your website WebMCP-ready, you should: (1) publish a .well-known/webmcp.json manifest describing your site's tools and intents, (2) add toolname and tooldescription attributes to your HTML forms, (3) register tools using the navigator.modelContext imperative API for complex interactions, (4) publish an llms.txt file describing your site for AI crawlers, (5) implement structured data (JSON-LD) for schema.org markup, and (6) ensure your robots.txt allows major AI crawlers like GPTBot and ClaudeBot."
            }
          },
          {
            "@type": "Question",
            "name": "Why does WebMCP readiness matter for SEO?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "As AI agents become primary web users alongside humans, websites need a structured interface layer for machines. WebMCP-ready sites are recommended more often by AI assistants, have higher task completion rates with AI agents, and appear more frequently in AI-generated answers from tools like ChatGPT, Perplexity, and Google AI Overviews. This is sometimes called GEO (Generative Engine Optimization) — the AI-age equivalent of traditional SEO."
            }
          },
          {
            "@type": "Question",
            "name": "What is a .well-known/webmcp.json manifest?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "The .well-known/webmcp.json manifest is a JSON file served from your domain root that acts like a sitemap for AI agents. It describes your site's name, purpose, pages (with intents), available tools (with input schemas), and flows (multi-step interactions). AI agents can discover this file before visiting any page, allowing them to understand your site's capabilities without executing JavaScript."
            }
          }
        ]
      })}} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">

        <header className="mb-12">
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#957fef]/10 text-[#957fef] font-semibold text-xs uppercase tracking-wide">
              Web Standards 2026
            </span>
            <span className="inline-block px-3 py-1 rounded-full bg-zinc-100 text-zinc-600 font-semibold text-xs uppercase tracking-wide">
              AI Agent Ready
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold text-zinc-900 mb-4 leading-tight">
            WebMCP Explained: The AI Agent Standard for Websites
          </h1>
          <p className="text-lg text-zinc-600 max-w-3xl leading-relaxed">
            WebMCP is the emerging W3C browser standard that gives AI agents a structured, reliable interface to interact with websites — moving beyond screen-scraping to precise tool contracts. Here's everything you need to know.
          </p>
          <p className="mt-3 text-sm text-zinc-400">
            <time dateTime="2026-02-27">Published February 2026</time> · By{' '}
            <a href={withUtmParams('https://www.linkedin.com/in/zainukhan/', 'webmcp-page')} target="_blank" rel="noopener noreferrer" className="text-[#957fef] hover:underline">Zain Khan</a>
            {' & '}
            <a href={withUtmParams('https://thehiflex.com', 'webmcp-page')} target="_blank" rel="noopener noreferrer" className="text-[#957fef] hover:underline">Harun</a>
          </p>
        </header>

        <nav aria-label="Page sections" className="mb-12 p-4 bg-white rounded-lg border border-zinc-200">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-3">On this page</p>
          <ol className="space-y-1 text-sm">
            <li><a href="#what-is-webmcp" className="text-[#957fef] hover:underline">1. What is WebMCP?</a></li>
            <li><a href="#how-it-works" className="text-[#957fef] hover:underline">2. How WebMCP Works</a></li>
            <li><a href="#webmcp-vs-mcp" className="text-[#957fef] hover:underline">3. WebMCP vs MCP — Key Differences</a></li>
            <li><a href="#chrome-146" className="text-[#957fef] hover:underline">4. Why Chrome 146 Is a Milestone</a></li>
            <li><a href="#make-ready" className="text-[#957fef] hover:underline">5. How to Make Your Website WebMCP-Ready</a></li>
            <li><a href="#why-matters" className="text-[#957fef] hover:underline">6. Why WebMCP Readiness Matters for SEO</a></li>
            <li><a href="#faq" className="text-[#957fef] hover:underline">7. Frequently Asked Questions</a></li>
          </ol>
        </nav>

        <section id="what-is-webmcp" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            What is WebMCP?
          </h2>
          <p className="text-zinc-700 leading-relaxed mb-4">
            <strong>WebMCP (Web Model Context Protocol)</strong> is a browser-level standard that enables websites to expose structured tools directly to AI agents. Instead of an AI agent visually "looking" at your website and trying to figure out how to interact with it — a slow, error-prone process — WebMCP provides a precise, machine-readable interface. Think of it as a universal remote control for your website that any AI agent can use.
          </p>
          <p className="text-zinc-700 leading-relaxed mb-4">
            Developed as a W3C community project with contributions from Google and Microsoft, WebMCP entered Chrome's DevTrial program in Chrome 146 in early 2026. It represents a fundamental shift in how the web is designed: until now, websites were built for human eyes. WebMCP adds a second interface layer — one designed for machines.
          </p>
          <p className="text-zinc-700 leading-relaxed mb-4">
            When a website implements WebMCP, an AI agent visiting that site can discover a structured list of available actions — book an appointment, search for products, submit a form, retrieve data — and execute them with complete precision. No guessing, no pixel-scraping, no hallucinated button clicks.
          </p>
          <div className="bg-[#957fef]/5 border border-[#957fef]/20 rounded-lg p-5 my-6">
            <p className="text-zinc-800 font-medium text-sm">
              <strong>In one sentence:</strong> WebMCP is to AI agents what HTML was to web browsers — a standard that makes the web natively readable by machines.
            </p>
          </div>
        </section>

        <section id="how-it-works" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            How WebMCP Works
          </h2>
          <p className="text-zinc-700 leading-relaxed mb-4">
            WebMCP works through two complementary pathways: a <strong>declarative HTML approach</strong> for simple interactions, and an <strong>imperative JavaScript API</strong> for complex ones.
          </p>

          <h3 className="text-xl font-semibold text-zinc-900 mt-8 mb-3">The Declarative Approach (HTML)</h3>
          <p className="text-zinc-700 leading-relaxed mb-4">
            The simplest way to implement WebMCP is to annotate your existing HTML forms with special attributes. Any AI agent that supports WebMCP can read these attributes and understand what the form does — without executing any JavaScript.
          </p>
          <pre className="bg-zinc-900 text-zinc-100 p-4 rounded-lg overflow-x-auto text-sm font-mono mb-4">
{`<form toolname="scan-website"
      tooldescription="Scan a website URL for WebMCP readiness">
  <input type="url" name="url" placeholder="https://example.com" />
  <button type="submit">Scan Now</button>
</form>`}
          </pre>
          <p className="text-zinc-700 leading-relaxed mb-4">
            This creates a dual-pathway: human users interact through the visual interface, while AI agents interact through the structured tool description. Both paths lead to the same outcome.
          </p>

          <h3 className="text-xl font-semibold text-zinc-900 mt-8 mb-3">The Imperative API (JavaScript)</h3>
          <p className="text-zinc-700 leading-relaxed mb-4">
            For complex interactions that can't be expressed in a single form, WebMCP provides the <code className="bg-zinc-100 px-1.5 py-0.5 rounded text-sm font-mono">navigator.modelContext</code> JavaScript API. This allows websites to register callable tools that AI agents can invoke directly:
          </p>
          <pre className="bg-zinc-900 text-zinc-100 p-4 rounded-lg overflow-x-auto text-sm font-mono mb-4">
{`if ('modelContext' in navigator) {
  navigator.modelContext.registerTool({
    name: 'scan-website',
    description: 'Evaluate a URL for WebMCP readiness',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Website URL to scan' }
      },
      required: ['url']
    },
    execute: async (params) => {
      return await runScan(params.url);
    }
  });
}`}
          </pre>

          <h3 className="text-xl font-semibold text-zinc-900 mt-8 mb-3">The .well-known/webmcp.json Manifest</h3>
          <p className="text-zinc-700 leading-relaxed mb-4">
            Similar to how <code className="bg-zinc-100 px-1.5 py-0.5 rounded text-sm font-mono">robots.txt</code> tells crawlers how to navigate your site, the <code className="bg-zinc-100 px-1.5 py-0.5 rounded text-sm font-mono">.well-known/webmcp.json</code> manifest tells AI agents what your site can do before they even open a page. It includes your site's name, a list of pages with their intents, available tools with input schemas, and multi-step flows.
          </p>
          <p className="text-zinc-700 leading-relaxed">
            AI agents that support pre-navigation discovery can read this file first, then interact with your site with full knowledge of its capabilities — dramatically improving task completion rates.
          </p>
        </section>

        <section id="webmcp-vs-mcp" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            WebMCP vs MCP — Key Differences
          </h2>
          <p className="text-zinc-700 leading-relaxed mb-6">
            The terms are often confused. Here's a clear breakdown:
          </p>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white mb-6">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-zinc-50">
                  <th className="px-4 py-3 font-semibold text-zinc-900">Dimension</th>
                  <th className="px-4 py-3 font-semibold text-[#957fef]">WebMCP</th>
                  <th className="px-4 py-3 font-semibold text-zinc-700">MCP (Model Context Protocol)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">Where it runs</td>
                  <td className="px-4 py-3 text-zinc-700">In the browser</td>
                  <td className="px-4 py-3 text-zinc-700">On a server you host</td>
                </tr>
                <tr className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">Who developed it</td>
                  <td className="px-4 py-3 text-zinc-700">Google + Microsoft (W3C)</td>
                  <td className="px-4 py-3 text-zinc-700">Anthropic</td>
                </tr>
                <tr className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">Setup required</td>
                  <td className="px-4 py-3 text-zinc-700">HTML attributes or a JSON manifest</td>
                  <td className="px-4 py-3 text-zinc-700">Build and host an MCP server</td>
                </tr>
                <tr className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">Who can use it</td>
                  <td className="px-4 py-3 text-zinc-700">Any website owner</td>
                  <td className="px-4 py-3 text-zinc-700">Developers with backend access</td>
                </tr>
                <tr className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">Agent interaction</td>
                  <td className="px-4 py-3 text-zinc-700">Through the browser session</td>
                  <td className="px-4 py-3 text-zinc-700">Direct API / tool calls</td>
                </tr>
                <tr className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">Best for</td>
                  <td className="px-4 py-3 text-zinc-700">Public websites, e-commerce, SaaS</td>
                  <td className="px-4 py-3 text-zinc-700">Internal tools, data pipelines</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-zinc-700 leading-relaxed">
            The two standards are complementary, not competing. A company might use MCP for internal AI tools (connecting models to databases and APIs) and WebMCP for their public website (allowing customer-facing AI agents to book appointments or make purchases). WebMCP is specifically designed for the open web.
          </p>
        </section>

        <section id="chrome-146" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            Why Chrome 146 Is a Milestone
          </h2>
          <p className="text-zinc-700 leading-relaxed mb-4">
            Chrome 146, released in early 2026, introduced WebMCP as a DevTrial — meaning developers can experiment with the <code className="bg-zinc-100 px-1.5 py-0.5 rounded text-sm font-mono">navigator.modelContext</code> API in real browsers today. This is the same lifecycle stage as other major web features before they become stable: experimental, but real.
          </p>
          <p className="text-zinc-700 leading-relaxed mb-4">
            The significance is hard to overstate. Chrome has over 3.3 billion users worldwide. When a feature enters Chrome's DevTrial, the path to broad adoption is set. Historically, standards that reach DevTrial in Chrome ship as stable features within 12–18 months and are then rapidly adopted by Edge (which is Chromium-based) and followed by Firefox and Safari.
          </p>
          <p className="text-zinc-700 leading-relaxed mb-4">
            For website owners and developers, this means: the window to be an early adopter is open right now. Websites that implement WebMCP in 2026 will have a meaningful head start before the standard becomes mainstream — the same way sites that adopted structured data in 2012 or mobile-first design in 2014 gained lasting advantages.
          </p>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 my-6">
            <p className="text-amber-900 text-sm font-medium">
              <strong>First-mover window:</strong> Search volume for "WebMCP" is currently very low — this is exactly when building authority is cheapest. Sites and content creators who establish expertise now will dominate rankings when mainstream adoption drives search volume up.
            </p>
          </div>
        </section>

        <section id="make-ready" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            How to Make Your Website WebMCP-Ready
          </h2>
          <p className="text-zinc-700 leading-relaxed mb-6">
            Getting started with WebMCP doesn't require a complete rebuild. Here are the steps ordered by impact and effort:
          </p>

          <ol className="space-y-8">
            <li className="flex gap-4">
              <span className="flex-shrink-0 w-8 h-8 bg-[#957fef] text-white rounded-full flex items-center justify-center font-bold text-sm">1</span>
              <div>
                <h3 className="font-semibold text-zinc-900 mb-1">Publish a .well-known/webmcp.json manifest</h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Create a JSON file at <code className="bg-zinc-100 px-1 rounded font-mono">/.well-known/webmcp.json</code> describing your site's name, pages (with intents), and available tools. This is the single most important step — AI agents that support manifest discovery will immediately understand your site's capabilities.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex-shrink-0 w-8 h-8 bg-[#957fef] text-white rounded-full flex items-center justify-center font-bold text-sm">2</span>
              <div>
                <h3 className="font-semibold text-zinc-900 mb-1">Add toolname and tooldescription to your forms</h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Annotate your key forms (search, contact, booking, checkout) with <code className="bg-zinc-100 px-1 rounded font-mono">toolname</code> and <code className="bg-zinc-100 px-1 rounded font-mono">tooldescription</code> attributes. This is a 2-line change per form that makes them discoverable by AI agents without JavaScript.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex-shrink-0 w-8 h-8 bg-[#957fef] text-white rounded-full flex items-center justify-center font-bold text-sm">3</span>
              <div>
                <h3 className="font-semibold text-zinc-900 mb-1">Create an /llms.txt file</h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Similar to robots.txt, <code className="bg-zinc-100 px-1 rounded font-mono">/llms.txt</code> provides AI crawlers (GPTBot, ClaudeBot, PerplexityBot) with a structured summary of your site's purpose, pages, and key topics. It directly influences whether AI assistants cite your site in responses.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex-shrink-0 w-8 h-8 bg-[#957fef] text-white rounded-full flex items-center justify-center font-bold text-sm">4</span>
              <div>
                <h3 className="font-semibold text-zinc-900 mb-1">Implement JSON-LD structured data</h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Add schema.org JSON-LD for your Organization, WebApplication (or Product), and FAQPage. This is used by both traditional search engines for rich results and AI systems to understand your content's meaning and context.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex-shrink-0 w-8 h-8 bg-[#957fef] text-white rounded-full flex items-center justify-center font-bold text-sm">5</span>
              <div>
                <h3 className="font-semibold text-zinc-900 mb-1">Update robots.txt to welcome AI crawlers</h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Explicitly allow major AI crawlers: GPTBot (ChatGPT), ClaudeBot (Claude/Anthropic), PerplexityBot, and Google-Extended. Many sites still block these by accident through overly restrictive wildcard rules.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex-shrink-0 w-8 h-8 bg-[#957fef] text-white rounded-full flex items-center justify-center font-bold text-sm">6</span>
              <div>
                <h3 className="font-semibold text-zinc-900 mb-1">Register tools with navigator.modelContext (advanced)</h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  For complex, multi-step interactions, register your site's core actions using the imperative API. This is the most powerful but also most effort-intensive step — best tackled after the foundational steps above are in place.
                </p>
              </div>
            </li>
          </ol>

          <div className="mt-10 p-6 bg-white border border-zinc-200 rounded-xl text-center">
            <p className="text-zinc-700 font-medium mb-3">See how WebMCP-ready your site already is</p>
            <button
              type="button"
              onClick={onScanClick}
              className="inline-flex items-center gap-2 bg-[#957fef] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[#7c65d4] transition-colors"
            >
              Scan your site for free
            </button>
            <p className="text-zinc-400 text-xs mt-2">No signup required. Results in seconds.</p>
          </div>
        </section>

        <section id="why-matters" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            Why WebMCP Readiness Matters for SEO in 2026
          </h2>
          <p className="text-zinc-700 leading-relaxed mb-4">
            Traditional SEO optimizes for how Google's crawler indexes and ranks your content. In 2026, there is now a second audience that determines your discoverability: AI agents and the large language models that power tools like ChatGPT, Perplexity, Claude, and Google AI Overviews.
          </p>
          <p className="text-zinc-700 leading-relaxed mb-4">
            This has given rise to a new discipline called <strong>GEO (Generative Engine Optimization)</strong> — optimizing your site so that AI systems cite, recommend, and interact with it effectively. WebMCP readiness is a core pillar of GEO.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-8">
            {[
              { value: '25–37%', label: 'Faster task completion for AI agents on WebMCP-ready sites' },
              { value: '98%', label: 'Success rate for AI agent interactions on compliant sites' },
              { value: '63%', label: 'Reduction in computational overhead vs visual scraping' },
            ].map((stat, i) => (
              <div key={i} className="bg-white border-t-4 border-[#957fef] rounded-lg p-4 text-center shadow-sm">
                <div className="text-2xl font-extrabold text-[#957fef]">{stat.value}</div>
                <div className="text-xs text-zinc-500 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          <p className="text-zinc-700 leading-relaxed mb-4">
            Beyond AI discoverability, WebMCP readiness is increasingly correlated with traditional SEO signals. Sites that implement structured data, clear semantic HTML, llms.txt, and proper robots.txt configuration tend to score better across the board: faster rendering, cleaner content extraction, and more trustworthy entity signals in Google's knowledge graph.
          </p>
          <p className="text-zinc-700 leading-relaxed">
            Put simply: optimizing for AI agents and optimizing for Google are no longer separate tasks. In 2026, the best practices for human-readable, fast, structured websites are the same best practices for AI-readable, agent-compatible ones.
          </p>
        </section>

        <section id="faq" className="mb-16 scroll-mt-24">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-6 pb-2 border-b-2 border-zinc-200">
            Frequently Asked Questions
          </h2>

          <div className="space-y-4">
            {[
              {
                q: 'What is WebMCP?',
                a: 'WebMCP (Web Model Context Protocol) is a W3C community standard that enables websites to expose structured tools directly to AI agents through the browser\'s navigator.modelContext API. It was jointly developed by Google and Microsoft and entered Chrome DevTrial in Chrome 146 in 2026.'
              },
              {
                q: 'What is the difference between WebMCP and MCP?',
                a: 'MCP (Model Context Protocol) is a server-side standard by Anthropic for connecting AI models to external APIs and data sources. WebMCP is a browser-level standard for public websites — it doesn\'t require a server, works through HTML annotations and a JSON manifest, and is designed for any website owner to implement.'
              },
              {
                q: 'How do I make my website WebMCP-ready?',
                a: 'Start by publishing a .well-known/webmcp.json manifest, adding toolname/tooldescription attributes to your key forms, creating an /llms.txt file, and implementing JSON-LD structured data. These four steps cover the majority of what WebMCP scanners check for.'
              },
              {
                q: 'Why does WebMCP readiness matter for SEO?',
                a: 'WebMCP-ready sites are recommended more often by AI assistants (ChatGPT, Perplexity, Claude), have better structured data signals for Google, and are better positioned as AI agents become a primary source of web traffic. This is called GEO — Generative Engine Optimization.'
              },
              {
                q: 'What is a .well-known/webmcp.json manifest?',
                a: 'A JSON file served at your domain root that describes your site\'s name, pages (with intents), tools (with schemas), and multi-step flows. It acts like a sitemap for AI agents — they read it before visiting any page to understand your site\'s capabilities.'
              },
              {
                q: 'Is WebMCP available in production today?',
                a: 'WebMCP entered Chrome\'s DevTrial in Chrome 146 (early 2026). This means it\'s available for developer experimentation. The declarative HTML approach (toolname/tooldescription attributes) and .well-known/webmcp.json manifests can be implemented on any website today — they are already read by AI crawlers even before browser APIs are fully standardized.'
              },
            ].map((item, i) => (
              <details key={i} className="border border-zinc-200 rounded-lg bg-white group">
                <summary className="px-4 py-3 font-semibold text-zinc-900 cursor-pointer list-none flex justify-between items-center">
                  {item.q}
                  <span className="text-zinc-400 group-open:rotate-180 transition-transform text-lg leading-none">+</span>
                </summary>
                <div className="px-4 pb-4 pt-2 border-t border-zinc-100">
                  <p className="text-zinc-600 text-sm leading-relaxed">{item.a}</p>
                </div>
              </details>
            ))}
          </div>
        </section>

        <footer className="pt-8 border-t border-zinc-200">
          <p className="text-sm text-zinc-500 mb-4">
            WebMCP is a W3C community incubation project. Technical documentation is available on the{' '}
            <a href={withUtmParams('https://github.com/webmachinelearning/webmcp', 'webmcp-page')} target="_blank" rel="noopener noreferrer" className="text-[#957fef] hover:underline font-medium">
              official WebMCP GitHub repository
            </a>.
          </p>
          <div className="flex flex-wrap gap-4 mt-4">
            <button
              type="button"
              onClick={onScanClick}
              className="inline-flex items-center gap-2 bg-[#957fef] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-[#7c65d4] transition-colors text-sm"
            >
              Scan your site now
            </button>
          </div>
        </footer>
      </div>
    </article>
  );
}
