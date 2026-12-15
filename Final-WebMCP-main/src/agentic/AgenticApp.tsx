import { Download, RotateCcw, ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect } from 'react';
import {
  XLSX_DOWNLOAD_PATH,
  XLSX_FILENAME,
} from './data/framework';
import { SidebarStepper } from './components/SidebarStepper';
import { DecisionBrief } from './components/DecisionBrief';
import { CanvasStep } from './components/steps/CanvasStep';
import { EvaluateStep } from './components/steps/EvaluateStep';
import { ScoreStep } from './components/steps/ScoreStep';
import { GatesStep } from './components/steps/GatesStep';
import { FinancialsStep } from './components/steps/FinancialsStep';
import { SuccessStep } from './components/steps/SuccessStep';
import { useAssessmentStore, useBriefReady, useCanvasComplete, useEvaluateComplete } from './store/assessmentStore';

export function AgenticApp() {
  const step = useAssessmentStore((s) => s.step);
  const setStep = useAssessmentStore((s) => s.setStep);
  const resetAll = useAssessmentStore((s) => s.resetAll);
  const canvasComplete = useCanvasComplete();
  const evaluateComplete = useEvaluateComplete();
  const briefReady = useBriefReady();

  useEffect(() => {
    document.title = 'Agentic AI Feasibility | webmcpscan.com';
  }, []);

  const canNext = () => {
    if (step === 1) return canvasComplete;
    if (step === 2) return evaluateComplete;
    if (step === 6) return briefReady;
    if (step === 7) return false;
    return true;
  };

  const nextLabel =
    step === 1
      ? canvasComplete
        ? 'Continue to Evaluate'
        : 'Complete canvas to continue'
      : step === 2
        ? evaluateComplete
          ? 'View scorecard'
          : 'Score all questions to continue'
        : step === 6
          ? briefReady
            ? 'Open Decision Brief'
            : 'Finish gates & scores for brief'
          : 'Next';

  return (
    <div className="min-h-screen bg-[linear-gradient(165deg,#f8fafc_0%,#ecfdf5_45%,#f1f5f9_100%)] text-slate-900">
      <div className="print:hidden border-b border-slate-200/80 bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              className="text-sm font-medium text-slate-600 hover:text-emerald-800 shrink-0"
            >
              ← WebMCP Scanner
            </a>
            <span className="hidden sm:inline text-slate-300">|</span>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 truncate">
                Agentic AI Feasibility
              </div>
              <div className="text-xs text-slate-500 truncate">
                Use-case readiness · gates · ROI · decision brief
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={XLSX_DOWNLOAD_PATH}
              download={XLSX_FILENAME}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              Download Excel
            </a>
            <button
              type="button"
              onClick={() => {
                if (confirm('Reset all answers for this assessment?')) resetAll();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="print:hidden mb-6 rounded-xl border border-emerald-200/80 bg-white/90 p-4 sm:p-5">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Agentic AI Use Case Feasibility
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Structured framework for IT leaders to decide whether a proposed agentic AI use case is
            worth pursuing — aligned to the workbook scoring model, hard gates, and financials.
          </p>
          <a
            href={XLSX_DOWNLOAD_PATH}
            download={XLSX_FILENAME}
            className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline"
          >
            <Download className="w-4 h-4" />
            Download the Excel workbook ({XLSX_FILENAME})
          </a>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
          <aside className="print:hidden lg:w-56 shrink-0 lg:sticky lg:top-24 lg:self-start rounded-xl border border-slate-200 bg-white/90 p-3">
            <SidebarStepper />
          </aside>

          <main className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white/95 p-4 sm:p-6 shadow-sm">
            {step === 1 && <CanvasStep />}
            {step === 2 && <EvaluateStep />}
            {step === 3 && <ScoreStep />}
            {step === 4 && <GatesStep />}
            {step === 5 && <FinancialsStep />}
            {step === 6 && <SuccessStep />}
            {step === 7 && <DecisionBrief />}

            <div className="print:hidden mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={step <= 1}
                onClick={() => setStep(step - 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              {step < 7 && (
                <button
                  type="button"
                  disabled={!canNext()}
                  onClick={() => setStep(step + 1)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-emerald-800"
                >
                  {nextLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </main>
        </div>
      </div>

      <style>{`
        @media print {
          body { background: white !important; }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}
