/**
 * WebMCP Compliance FAQ / About page
 */

import React, { useState } from 'react';
import { withUtmParams } from '../lib/url';

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "What is WebMCP?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "WebMCP is a standardized way for websites to \"talk\" directly to AI agents. Instead of an AI guessing how your site works by scraping code, WebMCP provides a clear Tool Contract that defines specific actions (searching, booking, filtering) for the AI to perform with 100% precision."
      }
    },
    {
      "@type": "Question",
      "name": "Is WebMCP compliance mandatory?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. Standard browsing remains unchanged. However, non-compliant sites are often slower or more expensive for AI agents to navigate, potentially leading to errors during complex tasks like shopping or booking."
      }
    },
    {
      "@type": "Question",
      "name": "Is WebMCP a security risk?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "WebMCP is often more secure. Traditional AI scrapers must see the whole screen. With WebMCP, you define exactly which tools are exposed, keeping sensitive data private from the agent's visual processing."
      }
    },
    {
      "@type": "Question",
      "name": "Can AI agents act without permission on WebMCP sites?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. WebMCP respects all existing authentication (logins, 2FA). The AI acts as a power user within your authorized session permissions."
      }
    },
    {
      "@type": "Question",
      "name": "What is a SMART scan?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "SMART is WebMCP Scan's AI-powered mode at https://webmcpscan.com. It runs Advanced readiness checks, then uses Gemini to suggest concrete code-level fixes for failing items such as missing llms.txt, weak semantic HTML, or MCP manifest gaps. Free with a small daily limit; no signup."
      }
    },
    {
      "@type": "Question",
      "name": "How do I get AI recommendations for WebMCP fixes?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Open https://webmcpscan.com, choose SMART Scan, enter your URL, and review the Gemini recommendations in the results. For deeper local use, download the free Windows app at https://webmcpscan.com/desktop."
      }
    },
    {
      "@type": "Question",
      "name": "What is a WebMCP checker?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "A WebMCP checker tests whether a site exposes browser WebMCP tools and related MCP and AI SEO signals. WebMCP Scan is a free online WebMCP checker, tester, and validator at https://webmcpscan.com."
      }
    }
  ]
};
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, ChevronUp, Code, Database } from 'lucide-react';
import { clsx } from 'clsx';

const FAQ_ITEMS = [
  {
    section: 'overview',
    items: [
      {
        q: 'What is WebMCP?',
        a: 'WebMCP is a standardized way for websites to "talk" directly to AI agents. Instead of an AI guessing how your site works by scraping code, WebMCP provides a clear Tool Contract that defines specific actions (searching, booking, filtering) for the AI to perform with 100% precision.',
      },
      {
        q: 'Is compliance mandatory?',
        a: 'No. Standard browsing remains unchanged. However, non-compliant sites are often slower or more expensive for AI agents to navigate, potentially leading to errors during complex tasks like shopping or booking.',
      },
      {
        q: 'What is a SMART scan?',
        a: 'SMART is our AI-powered mode: Advanced checks plus Gemini recommendations with concrete code-level fixes. Free at webmcpscan.com with a small daily limit — no signup.',
      },
      {
        q: 'How do I get AI recommendations for fixes?',
        a: 'Choose SMART Scan on the home page, enter your URL, and review the Gemini suggestions in the results. The Windows desktop app also supports SMART for local workflows.',
      },
      {
        q: 'What is a WebMCP checker?',
        a: 'A WebMCP checker tests whether a site exposes browser WebMCP tools and related MCP and AI SEO signals. WebMCP Scan is a free online WebMCP checker, tester, and validator.',
      },
    ],
  },
  {
    section: 'security',
    items: [
      {
        q: 'Is WebMCP a security risk?',
        a: 'WebMCP is often more secure. Traditional AI "scrapers" must see the whole screen. With WebMCP, you define exactly which tools are exposed, keeping sensitive data private from the agent\'s visual processing.',
      },
      {
        q: 'Can AI agents act without permission?',
        a: 'No. WebMCP respects all existing authentication (Logins, 2FA). The AI acts as a "power user" within your authorized session permissions.',
      },
    ],
  },
];

const STATS = [
  { value: '25–37%', label: 'Faster Completion' },
  { value: '98%', label: 'Success Rate' },
  { value: '63%', label: 'Lower API Costs' },
];

const BENEFITS = [
  { title: 'Reliability', desc: 'UI changes (colors/layouts) won\'t break the agent\'s ability to interact.' },
  { title: 'Efficiency', desc: 'Reduces computational overhead by 60% as agents don\'t need to "see" pixels.' },
  { title: 'SEO 2.0', desc: 'AI agents are more likely to recommend and use "Agent-Ready" destinations.' },
];

const USE_CASES = [
  { title: 'E-commerce', desc: 'Precise product filtering, cart management, and shipping calculation.' },
  { title: 'SaaS', desc: 'Direct data extraction for reports via natural language commands.' },
  { title: 'Booking', desc: '100% accurate real-time scheduling for restaurants or healthcare.' },
  { title: 'Internal Portals', desc: 'Employees using voice to interact with complex HR or CRM systems.' },
];

function FaqItem({ q, a, open }: { q: string; a: string; open: boolean }) {
  const [isOpen, setIsOpen] = useState(open);

  return (
    <div
      className={clsx(
        'border rounded-lg mb-4 transition-all',
        isOpen
          ? 'border-[#957fef] shadow-lg shadow-[#957fef]/10'
          : 'border-zinc-200 hover:border-zinc-300'
      )}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 text-left font-semibold flex justify-between items-center gap-2"
      >
        {q}
        {isOpen ? (
          <ChevronUp className="w-5 h-5 text-[#957fef] shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-zinc-400 shrink-0" />
        )}
      </button>
      <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="px-4 pb-4 pt-0 border-t border-zinc-100">
            <p className="text-zinc-600 text-sm leading-relaxed">{a}</p>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="min-h-screen bg-zinc-50/80 text-zinc-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="mb-12">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="WebMCP"
            className="h-10 sm:h-12 mx-auto mb-6 object-contain"
          />
          <span className="inline-block px-3 py-1 rounded-full bg-[#957fef]/10 text-[#957fef] font-semibold text-xs uppercase tracking-wide mb-4">
            Standards Preview 2026
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold text-zinc-900 mb-2">
            WebMCP Compliance
          </h1>
          <p className="text-zinc-600 max-w-2xl">
            The <strong>Web Model Context Protocol</strong> is a browser-level standard that transforms websites into &quot;remote controls&quot; for AI agents.
          </p>
        </header>

        <nav className="mb-12 flex flex-wrap gap-2">
          <a href="#overview" className="text-sm text-[#957fef] hover:text-[#712f79] hover:underline font-medium">
            General Overview
          </a>
          <span className="text-zinc-300">|</span>
          <a href="#benefits" className="text-sm text-[#957fef] hover:text-[#712f79] hover:underline font-medium">
            Benefits & Performance
          </a>
          <span className="text-zinc-300">|</span>
          <a href="#use-cases" className="text-sm text-[#957fef] hover:text-[#712f79] hover:underline font-medium">
            Real-World Examples
          </a>
          <span className="text-zinc-300">|</span>
          <a href="#security" className="text-sm text-[#957fef] hover:text-[#712f79] hover:underline font-medium">
            Privacy & Security
          </a>
          <span className="text-zinc-300">|</span>
          <a href="#implementation" className="text-sm text-[#957fef] hover:text-[#712f79] hover:underline font-medium">
            Implementation Guide
          </a>
        </nav>

        <section id="overview" className="mb-12 scroll-mt-24">
          <h2 className="text-xl font-bold text-zinc-900 border-b-2 border-zinc-200 pb-2 mb-6">
            General Overview
          </h2>
          {FAQ_ITEMS[0].items.map((item, i) => (
            <div key={item.q}>
              <FaqItem q={item.q} a={item.a} open={i === 0} />
            </div>
          ))}
        </section>

        <section id="benefits" className="mb-12 scroll-mt-24">
          <h2 className="text-xl font-bold text-zinc-900 border-b-2 border-zinc-200 pb-2 mb-6">
            Benefits & Performance
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {STATS.map((stat, i) => (
              <div
                key={i}
                className="bg-white p-4 rounded-lg text-center border-t-4 border-[#957fef] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="text-2xl font-extrabold text-[#957fef]">{stat.value}</div>
                <div className="text-xs text-zinc-500 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="px-4 py-3 bg-zinc-100 font-semibold text-zinc-900">Benefit</th>
                  <th className="px-4 py-3 bg-zinc-100 font-semibold text-zinc-900">How WebMCP Helps</th>
                </tr>
              </thead>
              <tbody>
                {BENEFITS.map((row, i) => (
                  <tr key={i} className="border-t border-zinc-100 transition-colors hover:bg-zinc-50">
                    <td className="px-4 py-3 font-medium text-zinc-900">{row.title}</td>
                    <td className="px-4 py-3 text-zinc-600">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="use-cases" className="mb-12 scroll-mt-24">
          <h2 className="text-xl font-bold text-zinc-900 border-b-2 border-zinc-200 pb-2 mb-6">
            Real-World Examples
          </h2>
          <ul className="space-y-2">
            {USE_CASES.map((item, i) => (
              <li
                key={i}
                className="flex gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 transition-all duration-200 hover:border-[#957fef]/50 hover:shadow-sm"
              >
                <span className="text-[#957fef] font-bold shrink-0">•</span>
                <span><strong>{item.title}:</strong> {item.desc}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="security" className="mb-12 scroll-mt-24">
          <h2 className="text-xl font-bold text-zinc-900 border-b-2 border-zinc-200 pb-2 mb-6">
            Privacy & Security
          </h2>
          <p className="text-sm text-zinc-600 mb-6 max-w-2xl">
            For a full statement on data practices, see our{' '}
            <a href="/privacy" className="text-[#957fef] hover:text-[#712f79] font-medium">
              Privacy Policy
            </a>
            .
          </p>
          {FAQ_ITEMS[1].items.map((item) => (
            <div key={item.q}>
              <FaqItem q={item.q} a={item.a} open={false} />
            </div>
          ))}
        </section>

        <section id="implementation" className="mb-12 scroll-mt-24">
          <h2 className="text-xl font-bold text-zinc-900 border-b-2 border-zinc-200 pb-2 mb-6">
            Implementation Guide
          </h2>

          <div className="mb-8">
            <h3 className="flex items-center gap-2 font-semibold text-zinc-900 mb-2">
              <Code className="w-4 h-4 text-[#957fef]" />
              1. Declarative API (HTML — Low Code)
            </h3>
            <p className="text-zinc-600 text-sm mb-3">
              Add attributes to existing forms to make them AI-discoverable.
            </p>
            <pre className="bg-[#1c110a] text-[#e5e5e5] p-4 rounded-lg overflow-x-auto text-xs sm:text-sm font-mono">
              {`<form webmcp-tool="book_appointment" 
      webmcp-description="Books a dental cleaning">
  <input type="date" name="appt_date" webmcp-desc="The date">
  <button type="submit">Book Now</button>
</form>`}
            </pre>
          </div>

          <div>
            <h3 className="flex items-center gap-2 font-semibold text-zinc-900 mb-2">
              <Database className="w-4 h-4 text-[#957fef]" />
              2. Imperative API (JavaScript — Advanced)
            </h3>
            <p className="text-zinc-600 text-sm mb-3">
              Register complex functions directly to the browser agent.
            </p>
            <pre className="bg-[#1c110a] text-[#e5e5e5] p-4 rounded-lg overflow-x-auto text-xs sm:text-sm font-mono">
              {`window.webMCP.registerTool({
  name: "calculate_shipping",
  description: "Calculates cost based on weight and zip.",
  parameters: {
    type: "object",
    properties: {
      weight: { type: "number" },
      zipCode: { type: "string" }
    }
  },
  execute: async (args) => {
    return await myBackendLogic(args);
  }
});`}
            </pre>
          </div>
        </section>

        <footer className="pt-8 border-t border-zinc-200">
          <p className="text-sm text-zinc-500">
            WebMCP is a W3C incubation project supported by major AI and browser vendors. Technical docs available on the{' '}
            <a
              href={withUtmParams('https://github.com/webmachinelearning/webmcp', 'about')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#957fef] hover:text-[#712f79] hover:underline font-medium"
            >
              official WebMCP GitHub
            </a>
            .
          </p>
        </footer>
      </div>
    </div>
  );
}
