/**
 * Contact page - feedback and advertising inquiries
 */

import { ZAIN_BIO, HARUN_BIO, PORTFOLIO_DESCRIPTION } from '../data/people';
import { withUtmParams } from '../lib/url';

export function ContactPage() {
  return (
    <div className="min-h-screen bg-zinc-50/80 text-zinc-900">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="mb-12">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="WebMCP"
            className="h-10 sm:h-12 mx-auto mb-6 object-contain"
          />
          <h1 className="text-2xl sm:text-4xl font-bold text-zinc-900 mb-4">
            Contact
          </h1>
          <p className="text-zinc-600 max-w-2xl mb-4">
            We welcome feedback on the scanner, bug reports, and collaboration ideas. For advertising or sponsorship inquiries, reach out—we keep it simple.
          </p>
          <p className="text-sm text-zinc-500 max-w-2xl">
            We typically respond within a few days.
          </p>
        </header>

        <section className="mb-10 space-y-6">
          <div className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-2">Feedback</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-4">
              Bug reports, scanner suggestions, or feature requests? We&apos;d love to hear from you.
            </p>
            <a
              href="mailto:webmcpscan@gmail.com"
              className="text-[#957fef] hover:text-[#712f79] font-medium"
              aria-label="Email WebMCP Scan for feedback"
            >
              webmcpscan@gmail.com
            </a>
          </div>

          <div className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-2">Advertising</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-4">
              Interested in sponsorship or ad placement?
            </p>
            <a
              href="mailto:webmcpscan@gmail.com"
              className="text-[#957fef] hover:text-[#712f79] font-medium"
              aria-label="Email WebMCP Scan for advertising inquiries"
            >
              webmcpscan@gmail.com
            </a>
          </div>
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-semibold text-zinc-900 mb-3">Links</h2>
          <div className="flex flex-wrap gap-4">
            <a
              href={withUtmParams('https://www.linkedin.com/in/harun-alhamdy/', 'contact')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#957fef] hover:text-[#712f79] font-medium"
              aria-label="LinkedIn - Harun"
              data-bio={HARUN_BIO}
            >
              LinkedIn (Harun)
            </a>
            <a
              href={withUtmParams('https://thehiflex.com', 'contact')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#957fef] hover:text-[#712f79] font-medium"
              aria-label="Portfolio - thehiflex"
              data-description={PORTFOLIO_DESCRIPTION}
            >
              Portfolio
            </a>
            <a
              href={withUtmParams('https://www.linkedin.com/in/zainukhan/', 'contact')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#957fef] hover:text-[#712f79] font-medium"
              aria-label="LinkedIn - Zain Khan (business inquiries)"
              data-bio={ZAIN_BIO}
            >
              LinkedIn (Zain — business inquiries)
            </a>
          </div>
        </section>

        <footer className="pt-8 border-t border-zinc-200">
          <p className="text-sm text-zinc-500">
            Built by Harun with support from Zain Khan.
          </p>
        </footer>
      </div>
    </div>
  );
}
