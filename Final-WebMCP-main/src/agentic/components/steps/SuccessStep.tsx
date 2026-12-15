import {
  GUARDRAIL_FIELDS,
  QUAL_CRITERIA,
  QUANT_METRICS,
} from '../../data/framework';
import { useAssessmentStore } from '../../store/assessmentStore';

export function SuccessStep() {
  const quant = useAssessmentStore((s) => s.quant);
  const qualNotes = useAssessmentStore((s) => s.qualNotes);
  const guardrails = useAssessmentStore((s) => s.guardrails);
  const setQuant = useAssessmentStore((s) => s.setQuant);
  const setQualNote = useAssessmentStore((s) => s.setQualNote);
  const setGuardrail = useAssessmentStore((s) => s.setGuardrail);

  const durationKey = GUARDRAIL_FIELDS.find((g) =>
    g.label.toLowerCase().includes('pilot duration'),
  )?.key;

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Success Criteria</h2>
        <p className="mt-1 text-sm text-slate-600">
          Define before implementation begins — quantitative targets, qualitative outcomes, pilot guardrails.
        </p>
      </header>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
          Quantitative metrics
        </h3>
        <div className="rounded-xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Metric</th>
                <th className="px-3 py-2 font-medium">Baseline</th>
                <th className="px-3 py-2 font-medium">Minimum</th>
                <th className="px-3 py-2 font-medium">Target</th>
                <th className="px-3 py-2 font-medium">Stretch</th>
              </tr>
            </thead>
            <tbody>
              {QUANT_METRICS.map((m) => (
                <tr key={m.key} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-800 min-w-[12rem]">{m.label}</td>
                  {(['baseline', 'minimum', 'target', 'stretch'] as const).map((field) => (
                    <td key={field} className="px-2 py-2">
                      <input
                        className="w-full min-w-[5rem] rounded-md border border-slate-300 bg-amber-50/50 px-2 py-1.5 text-sm"
                        value={quant[m.key]?.[field] ?? ''}
                        onChange={(e) => setQuant(m.key, field, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
          Qualitative criteria
        </h3>
        <div className="space-y-3">
          {QUAL_CRITERIA.map((q) => (
            <div key={q.key} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="font-medium text-slate-900">{q.label}</div>
              <div className="text-xs text-slate-500">
                Measured by: {q.howMeasured}
              </div>
              <div className="text-sm text-slate-600">Acceptable: {q.acceptable}</div>
              <input
                className="w-full rounded-md border border-slate-300 bg-amber-50/50 px-3 py-2 text-sm"
                placeholder="Notes for this criterion"
                value={qualNotes[q.key] ?? ''}
                onChange={(e) => setQualNote(q.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
          Pilot guardrails
        </h3>
        <div className="space-y-3">
          {GUARDRAIL_FIELDS.map((g) => (
            <label key={g.key} className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-800">{g.label}</span>
              {durationKey && g.key === durationKey ? (
                <div className="flex flex-wrap gap-2">
                  {[30, 60, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setGuardrail(g.key, String(d))}
                      className={`px-3 py-1.5 rounded-md text-sm border font-medium ${
                        guardrails[g.key] === String(d)
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-amber-50/70 border-slate-300'
                      }`}
                    >
                      {d} days
                    </button>
                  ))}
                  <input
                    className="flex-1 min-w-[8rem] rounded-md border border-slate-300 bg-amber-50/50 px-3 py-1.5 text-sm"
                    placeholder="Custom days"
                    value={guardrails[g.key] ?? ''}
                    onChange={(e) => setGuardrail(g.key, e.target.value)}
                  />
                </div>
              ) : (
                <input
                  className="w-full rounded-md border border-slate-300 bg-amber-50/50 px-3 py-2 text-sm"
                  value={guardrails[g.key] ?? ''}
                  onChange={(e) => setGuardrail(g.key, e.target.value)}
                />
              )}
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
