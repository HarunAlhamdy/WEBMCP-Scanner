import { Lock, Check } from 'lucide-react';
import { STEPS } from '../data/framework';
import {
  useAssessmentStore,
  useBriefReady,
  useCanvasComplete,
  useEvaluateComplete,
  useGatesComplete,
} from '../store/assessmentStore';
import { clsx } from 'clsx';

export function SidebarStepper() {
  const step = useAssessmentStore((s) => s.step);
  const setStep = useAssessmentStore((s) => s.setStep);
  const canvasComplete = useCanvasComplete();
  const evaluateComplete = useEvaluateComplete();
  const gatesComplete = useGatesComplete();
  const briefReady = useBriefReady();

  const unlocked = (id: number) => {
    if (id === 1) return true;
    if (id === 2) return canvasComplete;
    if (id === 3) return evaluateComplete;
    if (id === 4) return evaluateComplete;
    if (id === 5) return evaluateComplete;
    if (id === 6) return evaluateComplete;
    if (id === 7) return briefReady;
    return false;
  };

  const done = (id: number) => {
    if (id === 1) return canvasComplete;
    if (id === 2) return evaluateComplete;
    if (id === 4) return gatesComplete;
    return step > id && unlocked(id);
  };

  return (
    <nav className="print:hidden space-y-1">
      <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500 font-semibold mb-3 px-2">
        Steps
      </p>
      {STEPS.map((s) => {
        const open = unlocked(s.id);
        const active = step === s.id;
        const complete = done(s.id);
        return (
          <button
            key={s.id}
            type="button"
            disabled={!open}
            onClick={() => open && setStep(s.id)}
            className={clsx(
              'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
              active && 'bg-emerald-700 text-white shadow-sm',
              !active && open && 'text-slate-700 hover:bg-slate-100',
              !open && 'text-slate-400 cursor-not-allowed',
            )}
          >
            <span
              className={clsx(
                'flex h-6 w-6 items-center justify-center rounded-md text-xs font-semibold shrink-0',
                active && 'bg-white/20 text-white',
                !active && complete && 'bg-emerald-100 text-emerald-800',
                !active && !complete && open && 'bg-slate-200 text-slate-700',
                !open && 'bg-slate-100 text-slate-400',
              )}
            >
              {!open ? <Lock className="w-3 h-3" /> : complete && !active ? <Check className="w-3.5 h-3.5" /> : s.id}
            </span>
            <span className="font-medium">{s.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
