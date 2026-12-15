import { GATES } from '../../data/framework';
import { useAssessmentStore, useGateDerived } from '../../store/assessmentStore';
import { clsx } from 'clsx';
import type { GateResult } from '../../lib/scoring';

export function GatesStep() {
  const gates = useAssessmentStore((s) => s.gates);
  const gateNotes = useAssessmentStore((s) => s.gateNotes);
  const setGate = useAssessmentStore((s) => s.setGate);
  const setGateNote = useAssessmentStore((s) => s.setGateNote);
  const status = useGateDerived();

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">Hard Gates</h2>
        <p className="mt-1 text-sm text-slate-600">
          Any single Fail is a mandatory HOLD, regardless of the composite score.
        </p>
      </header>

      {status.blocked && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 font-medium">
          HOLD — failed: {status.failed.map((g) => `${g.id} ${g.name}`).join(' · ')}
        </div>
      )}
      {status.incomplete && !status.blocked && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Gate status incomplete — set Pass or Fail on every gate.
        </div>
      )}
      {status.allPass && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 font-medium">
          ALL PASS — no hard-gate blockers.
        </div>
      )}

      <div className="space-y-3">
        {GATES.map((g) => (
          <div key={g.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs font-bold tracking-wide text-emerald-800">{g.id}</span>
              <span className="font-semibold text-slate-900">{g.name}</span>
            </div>
            <p className="text-sm text-slate-600">{g.condition}</p>
            <div className="flex gap-2">
              {(['Pass', 'Fail'] as GateResult[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setGate(g.id, v)}
                  className={clsx(
                    'px-4 py-2 rounded-md text-sm font-semibold border transition-colors',
                    gates[g.id] === v && v === 'Pass' && 'bg-emerald-700 text-white border-emerald-700',
                    gates[g.id] === v && v === 'Fail' && 'bg-red-700 text-white border-red-700',
                    gates[g.id] !== v && 'bg-amber-50/70 border-slate-300 text-slate-700 hover:border-slate-500',
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Evidence / notes"
              className="w-full rounded-md border border-slate-300 bg-amber-50/50 px-3 py-2 text-sm"
              value={gateNotes[g.id] ?? ''}
              onChange={(e) => setGateNote(g.id, e.target.value)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
