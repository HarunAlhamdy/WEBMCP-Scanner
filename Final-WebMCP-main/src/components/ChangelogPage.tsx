/**
 * Changelog page - version history
 */

import { changelog } from '../data/changelog';

const TYPE_LABELS: Record<string, string> = {
  added: 'Added',
  fixed: 'Fixed',
  improved: 'Improved',
  changed: 'Changed',
};

const TYPE_STYLES: Record<string, string> = {
  added: 'bg-emerald-100 text-emerald-800',
  fixed: 'bg-amber-100 text-amber-800',
  improved: 'bg-[#957fef]/20 text-[#712f79]',
  changed: 'bg-zinc-100 text-zinc-700',
};

export function ChangelogPage() {
  return (
    <div className="min-h-screen bg-zinc-50/80 text-zinc-900">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="mb-12">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="WebMCP"
            className="h-10 sm:h-12 mx-auto mb-6 object-contain"
          />
          <span className="inline-block px-3 py-1 rounded-full bg-[#957fef]/10 text-[#957fef] font-semibold text-xs uppercase tracking-wide mb-4">
            Changelog
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold text-zinc-900 mb-2">
            What&apos;s New
          </h1>
          <p className="text-zinc-600 max-w-2xl">
            We&apos;re constantly improving the scanner. Check back to see updates and run a fresh scan.
          </p>
        </header>

        <section className="space-y-8">
          {changelog.map((entry, idx) => (
            <div
              key={entry.version}
              className="border border-zinc-200 rounded-lg p-6 bg-white"
            >
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="font-bold text-zinc-900">v{entry.version}</span>
                <span className="text-zinc-500 text-sm">{entry.date}</span>
              </div>
              <ul className="space-y-2">
                {entry.changes.map((change, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded text-xs font-medium ${TYPE_STYLES[change.type] ?? 'bg-zinc-100 text-zinc-600'}`}
                    >
                      {TYPE_LABELS[change.type] ?? change.type}
                    </span>
                    <span className="text-zinc-600">{change.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
