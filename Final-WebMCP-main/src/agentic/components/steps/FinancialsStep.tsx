import {
  AGENTIC_COST_LINES,
  CURRENT_COST_LINES,
} from '../../data/framework';
import { formatMoney, formatPct } from '../../lib/scoring';
import { useAssessmentStore, useRoiDerived } from '../../store/assessmentStore';

function NumInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <input
      type="number"
      min={0}
      step={100}
      className="w-full rounded-md border border-slate-300 bg-amber-50/60 px-3 py-2 text-sm text-right tabular-nums"
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => onChange(Number(e.target.value) || 0)}
    />
  );
}

export function FinancialsStep() {
  const currentCosts = useAssessmentStore((s) => s.currentCosts);
  const agenticOneTime = useAssessmentStore((s) => s.agenticOneTime);
  const agenticRecurring = useAssessmentStore((s) => s.agenticRecurring);
  const setCurrentCost = useAssessmentStore((s) => s.setCurrentCost);
  const setAgenticOneTime = useAssessmentStore((s) => s.setAgenticOneTime);
  const setAgenticRecurring = useAssessmentStore((s) => s.setAgenticRecurring);
  const roi = useRoiDerived();

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Financial Model</h2>
        <p className="mt-1 text-sm text-slate-600">
          Enter real numbers. ROI, payback, and 3-year NPV (10% discount) calculate live.
        </p>
      </header>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
          Current state — annual cost
        </h3>
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Cost component</th>
                <th className="px-3 py-2 font-medium w-40">Annual ($)</th>
              </tr>
            </thead>
            <tbody>
              {CURRENT_COST_LINES.map((line) => (
                <tr key={line.key} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-800">{line.label}</td>
                  <td className="px-3 py-2">
                    <NumInput
                      value={currentCosts[line.key] ?? 0}
                      onChange={(n) => setCurrentCost(line.key, n)}
                    />
                  </td>
                </tr>
              ))}
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                <td className="px-3 py-2">Total current annual cost</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatMoney(roi.totalCurrentAnnualCost)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
          Agentic solution — cost model
        </h3>
        <div className="rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Cost component</th>
                <th className="px-3 py-2 font-medium w-36">One-time ($)</th>
                <th className="px-3 py-2 font-medium w-36">Annual recurring ($)</th>
              </tr>
            </thead>
            <tbody>
              {AGENTIC_COST_LINES.map((line) => (
                <tr key={line.key} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-800">{line.label}</td>
                  <td className="px-3 py-2">
                    <NumInput
                      value={agenticOneTime[line.key] ?? 0}
                      onChange={(n) => setAgenticOneTime(line.key, n)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <NumInput
                      value={agenticRecurring[line.key] ?? 0}
                      onChange={(n) => setAgenticRecurring(line.key, n)}
                    />
                  </td>
                </tr>
              ))}
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                <td className="px-3 py-2">Totals</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatMoney(roi.oneTimeInvestment)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatMoney(roi.totalNewAnnualOperatingCost)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          ['Net annual benefit', formatMoney(roi.netAnnualBenefit)],
          ['Payback (months)', roi.paybackMonths != null ? String(roi.paybackMonths) : 'N/A'],
          ['Year 1 ROI', roi.year1Roi != null ? formatPct(roi.year1Roi) : 'N/A'],
          ['3-Year NPV @ 10%', formatMoney(roi.npv3 ?? 0)],
          ['One-time investment', formatMoney(roi.oneTimeInvestment)],
          ['New annual operating cost', formatMoney(roi.totalNewAnnualOperatingCost)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs uppercase tracking-wider text-slate-500">{label}</div>
            <div className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">{value}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
