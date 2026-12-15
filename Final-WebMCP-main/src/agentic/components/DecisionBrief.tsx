import { CANVAS_SECTIONS, GATES, XLSX_DOWNLOAD_PATH } from '../data/framework';
import { formatMoney, formatPct } from '../lib/scoring';
import {
  useAssessmentStore,
  useRecommendationDerived,
  useRoiDerived,
  useScoreDerived,
} from '../store/assessmentStore';

export function DecisionBrief() {
  const canvas = useAssessmentStore((s) => s.canvas);
  const gateNotes = useAssessmentStore((s) => s.gateNotes);
  const gates = useAssessmentStore((s) => s.gates);
  const briefNotes = useAssessmentStore((s) => s.briefNotes);
  const setBriefNotes = useAssessmentStore((s) => s.setBriefNotes);
  const scores = useScoreDerived();
  const roi = useRoiDerived();
  const recommendation = useRecommendationDerived();

  const nameField = CANVAS_SECTIONS[0]?.fields[0]?.key;
  const problemField = CANVAS_SECTIONS[0]?.fields.find((f) =>
    f.label.toLowerCase().includes('problem'),
  )?.key;
  const solutionField = CANVAS_SECTIONS[0]?.fields.find((f) =>
    f.label.toLowerCase().includes('proposed'),
  )?.key;
  const sponsorField = CANVAS_SECTIONS[0]?.fields.find((f) =>
    f.label.toLowerCase().includes('sponsor'),
  )?.key;

  return (
    <div className="space-y-6">
      <header className="print:hidden flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
            One-Page Decision Brief
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Print or save as PDF from your browser. Progress is stored locally in this browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={XLSX_DOWNLOAD_PATH}
            download
            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Download Excel
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Print / Save PDF
          </button>
        </div>
      </header>

      <div className="print:hidden">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-800">Risks & next steps (notes)</span>
          <textarea
            rows={3}
            className="w-full rounded-md border border-slate-300 bg-amber-50/50 px-3 py-2 text-sm"
            value={briefNotes}
            onChange={(e) => setBriefNotes(e.target.value)}
          />
        </label>
      </div>

      <article
        id="decision-brief"
        className="rounded-xl border border-slate-300 bg-white p-6 sm:p-8 space-y-6 print:border-0 print:p-0 print:rounded-none"
      >
        <div className="border-b border-slate-200 pb-4">
          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500 font-semibold">
            webmcpscan.com · Agentic Feasibility
          </p>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">
            {nameField && canvas[nameField] ? canvas[nameField] : 'Untitled use case'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sponsor: {sponsorField ? canvas[sponsorField] || '—' : '—'}
          </p>
        </div>

        <div
          className={`rounded-lg px-4 py-3 ${
            recommendation.kind === 'hold'
              ? 'bg-red-50 border border-red-200 text-red-900'
              : recommendation.kind === 'incomplete'
                ? 'bg-amber-50 border border-amber-200 text-amber-950'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-950'
          }`}
        >
          {recommendation.kind === 'band' ? (
            <>
              <div className="text-lg font-semibold">
                {recommendation.label} · Composite {recommendation.composite.toFixed(2)}
              </div>
              <div className="text-sm mt-0.5">{recommendation.detail}</div>
            </>
          ) : (
            <div className="font-semibold">{recommendation.reason}</div>
          )}
        </div>

        <section className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Problem
            </h3>
            <p className="text-slate-800 whitespace-pre-wrap">
              {problemField ? canvas[problemField] || '—' : '—'}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Proposed solution
            </h3>
            <p className="text-slate-800 whitespace-pre-wrap">
              {solutionField ? canvas[solutionField] || '—' : '—'}
            </p>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Scorecard
          </h3>
          <table className="w-full text-sm">
            <tbody>
              {scores.dimensions.map((d) => (
                <tr key={d.id} className="border-t border-slate-100">
                  <td className="py-1.5 pr-2 text-slate-700">
                    {d.id} {d.title}
                  </td>
                  <td className="py-1.5 text-right tabular-nums font-medium">
                    {d.average != null ? d.average.toFixed(2) : '—'}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-slate-300 font-semibold">
                <td className="py-2">Composite</td>
                <td className="py-2 text-right tabular-nums">
                  {scores.composite != null ? scores.composite.toFixed(2) : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Hard gates
          </h3>
          <ul className="text-sm space-y-1">
            {GATES.map((g) => (
              <li key={g.id} className="flex gap-2">
                <span
                  className={`font-semibold w-12 ${
                    gates[g.id] === 'Fail'
                      ? 'text-red-700'
                      : gates[g.id] === 'Pass'
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                  }`}
                >
                  {gates[g.id] || '—'}
                </span>
                <span className="text-slate-800">
                  {g.id} {g.name}
                  {gateNotes[g.id] ? ` — ${gateNotes[g.id]}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Net annual benefit</div>
            <div className="font-semibold tabular-nums text-lg">
              {formatMoney(roi.netAnnualBenefit)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Payback / Y1 ROI / NPV3</div>
            <div className="font-semibold tabular-nums">
              {roi.paybackMonths != null ? `${roi.paybackMonths} mo` : 'N/A'} ·{' '}
              {roi.year1Roi != null ? formatPct(roi.year1Roi) : 'N/A'} ·{' '}
              {formatMoney(roi.npv3 ?? 0)}
            </div>
          </div>
        </section>

        {briefNotes.trim() && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Risks & next steps
            </h3>
            <p className="text-sm text-slate-800 whitespace-pre-wrap">{briefNotes}</p>
          </section>
        )}
      </article>
    </div>
  );
}
