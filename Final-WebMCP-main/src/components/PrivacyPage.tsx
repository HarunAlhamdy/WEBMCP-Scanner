/**
 * Privacy Policy — WebMCP Scan (webmcpscan.com)
 */

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-zinc-50/80 text-zinc-900">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="mb-10">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="WebMCP"
            className="h-10 sm:h-12 mx-auto mb-6 object-contain"
          />
          <span className="inline-block px-3 py-1 rounded-full bg-[#957fef]/10 text-[#957fef] font-semibold text-xs uppercase tracking-wide mb-4">
            Legal
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold text-zinc-900 mb-3">Privacy Policy</h1>
          <p className="text-sm text-zinc-500">Effective date: April 7, 2026</p>
          <p className="text-zinc-600 mt-4 max-w-2xl leading-relaxed">
            This policy describes how WebMCP Scan (&quot;we,&quot; &quot;our&quot;) collects, uses, and shares information when you use
            our website and scanner at webmcpscan.com and related services operated with Firebase (Google Cloud).
          </p>
        </header>

        <div className="space-y-10 text-zinc-700 leading-relaxed">
          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Who we are</h2>
            <p className="text-sm">
              WebMCP Scan is a free compatibility scanner for websites. Contact:{' '}
              <a href="mailto:webmcpscan@gmail.com" className="text-[#957fef] hover:text-[#712f79] font-medium">
                webmcpscan@gmail.com
              </a>
              . We do not operate a user login or account system on the public scanner site.
            </p>
          </section>

          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Information we collect</h2>
            <ul className="list-disc list-inside space-y-2 text-sm">
              <li>
                <strong className="text-zinc-800">IP address and technical data.</strong> We use your IP address (and similar
                request metadata) for rate limiting and abuse prevention. For those features we store derived identifiers (for
                example hashed values) and counters in our database, not full browsing profiles.
              </li>
              <li>
                <strong className="text-zinc-800">URLs you submit.</strong> You provide URLs to scan. Our servers fetch those
                pages to run checks. Page content is processed to produce your scan results.
              </li>
              <li>
                <strong className="text-zinc-800">Leaderboard data.</strong> If you run a scan that is not marked private, we may
                store the normalized site origin (hostname-level), score, scan type, and timestamp so it can appear on our public
                leaderboard.
              </li>
              <li>
                <strong className="text-zinc-800">Optional authorization header (Advanced scans).</strong> If you choose to send a
                token so we can fetch a protected page, we use it only to request that URL during the scan. We do not use it to
                build an account profile in our application database.
              </li>
              <li>
                <strong className="text-zinc-800">SMART scans.</strong> SMART mode uses Firebase App Check (including reCAPTCHA
                Enterprise as configured) to reduce automated abuse. We may send derived page text to Google&apos;s AI services
                (for example Gemini / Vertex AI) to generate recommendations. Those services are governed by Google&apos;s
                policies.
              </li>
              <li>
                <strong className="text-zinc-800">Usage statistics.</strong> We maintain aggregate counters such as total visits
                and total scans.
              </li>
              <li>
                <strong className="text-zinc-800">Sponsor link clicks.</strong> We record aggregate click counts for sponsor links
                shown on the site.
              </li>
              <li>
                <strong className="text-zinc-800">License and purchase verification.</strong> If you use paid features, we may
                process license keys and purchase identifiers with Gumroad to verify eligibility. A cryptographic hash of a used
                license key may be stored to prevent reuse.
              </li>
              <li>
                <strong className="text-zinc-800">Browser storage.</strong> We may use session storage in your browser (for example
                to avoid counting the same visit on every refresh).
              </li>
              <li>
                <strong className="text-zinc-800">Hosting logs.</strong> Our hosting and cloud provider (Google Firebase / Google
                Cloud) may log requests, IP addresses, user agents, and similar technical data as part of operating the service.
              </li>
            </ul>
          </section>

          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Why we use this information</h2>
            <ul className="list-disc list-inside space-y-2 text-sm">
              <li>To run scans and show results to you.</li>
              <li>To enforce fair use limits and protect the service from abuse.</li>
              <li>To operate optional public leaderboard features when you do not choose a private scan.</li>
              <li>To verify paid entitlements where applicable.</li>
              <li>To improve reliability and security (including App Check for SMART mode).</li>
            </ul>
          </section>

          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Third-party services</h2>
            <p className="text-sm mb-3">
              We rely on vendors that process data under their own terms. You should review their policies:
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm">
              <li>
                <a
                  href="https://firebase.google.com/support/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#957fef] hover:text-[#712f79] font-medium"
                >
                  Firebase / Google Cloud (hosting, database, App Check, storage)
                </a>
              </li>
              <li>
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#957fef] hover:text-[#712f79] font-medium"
                >
                  Google (including AI services used for SMART recommendations where enabled)
                </a>
              </li>
              <li>
                <a
                  href="https://gumroad.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#957fef] hover:text-[#712f79] font-medium"
                >
                  Gumroad (license and purchase verification when you use paid flows)
                </a>
              </li>
            </ul>
          </section>

          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Your choices</h2>
            <ul className="list-disc list-inside space-y-2 text-sm">
              <li>Use the private scan option where offered if you do not want your scan reflected on the public leaderboard.</li>
              <li>Do not enable Advanced mode or do not provide a token if you do not want our servers to send that header to your URL.</li>
              <li>Avoid SMART mode if you do not want content processed through Google&apos;s AI APIs.</li>
              <li>Use Local-only / no AI on the scanner form to skip Gemini. The public website still fetches the URL on our servers.</li>
              <li>For proprietary or unreleased workspaces, run the CLI with <code className="font-mono">--local --path</code> or the desktop app so files stay on your machine and no third-party AI API is called.</li>
              <li>Contact us at the email above with questions about this policy.</li>
            </ul>
          </section>

          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Contact page</h2>
            <p className="text-sm">
              Our Contact page uses mailto links only. Email you send goes through your mail provider and ours; we do not collect
              that content through a web form on this site.
            </p>
          </section>

          <section className="border border-zinc-200 rounded-lg p-6 bg-white">
            <h2 className="text-lg font-semibold text-zinc-900 mb-3">Changes</h2>
            <p className="text-sm">
              We may update this policy from time to time. The effective date at the top will change when we do. Continued use of
              the site after changes means you accept the updated policy.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
