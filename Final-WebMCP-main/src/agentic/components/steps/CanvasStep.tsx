import {
  AUTONOMY_LEVELS,
  CANVAS_SECTIONS,
} from '../../data/framework';
import { useAssessmentStore } from '../../store/assessmentStore';

export function CanvasStep() {
  const canvas = useAssessmentStore((s) => s.canvas);
  const setCanvas = useAssessmentStore((s) => s.setCanvas);

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Use Case Canvas</h2>
        <p className="mt-1 text-sm text-slate-600">
          If you cannot fill every field, the use case is not well enough defined to evaluate.
        </p>
      </header>

      {CANVAS_SECTIONS.map((sec) => (
        <section key={sec.id} className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800 border-b border-slate-200 pb-2">
            {sec.title}
          </h3>
          <div className="grid gap-4">
            {sec.fields.map((f) => (
              <label key={f.key} className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-800">{f.label}</span>
                {f.autonomy ? (
                  <select
                    className="w-full rounded-md border border-slate-300 bg-amber-50/60 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                    value={canvas[f.key] ?? ''}
                    onChange={(e) => setCanvas(f.key, e.target.value)}
                  >
                    <option value="">Select…</option>
                    {AUTONOMY_LEVELS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                ) : f.multiline ? (
                  <textarea
                    rows={3}
                    className="w-full rounded-md border border-slate-300 bg-amber-50/60 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                    value={canvas[f.key] ?? ''}
                    onChange={(e) => setCanvas(f.key, e.target.value)}
                  />
                ) : (
                  <input
                    type="text"
                    className="w-full rounded-md border border-slate-300 bg-amber-50/60 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                    value={canvas[f.key] ?? ''}
                    onChange={(e) => setCanvas(f.key, e.target.value)}
                  />
                )}
              </label>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
