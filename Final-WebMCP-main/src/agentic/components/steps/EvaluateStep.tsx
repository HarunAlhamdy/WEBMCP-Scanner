import { useState } from 'react';
import { DIMENSIONS } from '../../data/framework';
import { useAssessmentStore } from '../../store/assessmentStore';
import { clsx } from 'clsx';

export function EvaluateStep() {
  const [openId, setOpenId] = useState(DIMENSIONS[0]?.id ?? 'D1');
  const scores = useAssessmentStore((s) => s.scores);
  const evidence = useAssessmentStore((s) => s.evidence);
  const setScore = useAssessmentStore((s) => s.setScore);
  const setEvidence = useAssessmentStore((s) => s.setEvidence);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Feasibility Assessment</h2>
        <p className="mt-1 text-sm text-slate-600">
          Score every question 1–5 and add evidence. Rubrics define what each score means for that dimension.
        </p>
      </header>

      <div className="space-y-3">
        {DIMENSIONS.map((d) => {
          const answered = d.questions.filter((q) => typeof scores[q.id] === 'number').length;
          const isOpen = openId === d.id;
          return (
            <div key={d.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <button
                type="button"
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
                onClick={() => setOpenId(isOpen ? '' : d.id)}
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {d.id}: {d.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Weight {(d.weight * 100).toFixed(0)}% · {answered}/{d.questions.length} scored
                  </div>
                </div>
                <span className="text-slate-400 text-sm">{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen && (
                <div className="px-4 pb-4 space-y-4 border-t border-slate-100 pt-3">
                  <p className="text-sm text-slate-600">{d.blurb}</p>
                  <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 rounded-lg p-3">
                    <span className="font-semibold text-slate-700">Rubric: </span>
                    {d.rubric}
                  </p>
                  {d.questions.map((q) => (
                    <div key={q.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                      <div className="text-sm font-medium text-slate-800">
                        <span className="text-emerald-800 mr-2">{q.n}.</span>
                        {q.text}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setScore(q.id, n)}
                            className={clsx(
                              'h-9 w-9 rounded-md text-sm font-semibold border transition-colors',
                              scores[q.id] === n
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-amber-50/70 border-slate-300 text-slate-700 hover:border-emerald-600',
                            )}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Evidence / notes"
                        className="w-full rounded-md border border-slate-300 bg-amber-50/50 px-3 py-2 text-sm"
                        value={evidence[q.id] ?? ''}
                        onChange={(e) => setEvidence(q.id, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
