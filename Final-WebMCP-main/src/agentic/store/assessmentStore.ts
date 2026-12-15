import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AGENTIC_COST_LINES,
  CANVAS_SECTIONS,
  CURRENT_COST_LINES,
  DIMENSIONS,
  GATES,
  GUARDRAIL_FIELDS,
  QUANT_METRICS,
  QUAL_CRITERIA,
  type AutonomyLevel,
} from '../data/framework';
import {
  computeGateStatus,
  computeRoi,
  computeScores,
  finalRecommendation,
  type GateResult,
} from '../lib/scoring';

function emptyCanvas(): Record<string, string> {
  const o: Record<string, string> = {};
  for (const s of CANVAS_SECTIONS) {
    for (const f of s.fields) o[f.key] = '';
  }
  return o;
}

function emptyScores(): Record<string, number | null> {
  const o: Record<string, number | null> = {};
  for (const d of DIMENSIONS) {
    for (const q of d.questions) o[q.id] = null;
  }
  return o;
}

function emptyEvidence(): Record<string, string> {
  const o: Record<string, string> = {};
  for (const d of DIMENSIONS) {
    for (const q of d.questions) o[q.id] = '';
  }
  return o;
}

function emptyGates(): Record<string, GateResult> {
  const o: Record<string, GateResult> = {};
  for (const g of GATES) o[g.id] = '';
  return o;
}

function emptyGateNotes(): Record<string, string> {
  const o: Record<string, string> = {};
  for (const g of GATES) o[g.id] = '';
  return o;
}

function emptyNums(keys: { key: string }[]): Record<string, number> {
  const o: Record<string, number> = {};
  for (const k of keys) o[k.key] = 0;
  return o;
}

function emptyQuant() {
  const o: Record<string, { baseline: string; minimum: string; target: string; stretch: string }> = {};
  for (const m of QUANT_METRICS) {
    o[m.key] = { baseline: '', minimum: '', target: '', stretch: '' };
  }
  return o;
}

function emptyQualNotes(): Record<string, string> {
  const o: Record<string, string> = {};
  for (const q of QUAL_CRITERIA) o[q.key] = '';
  return o;
}

function emptyGuardrails(): Record<string, string> {
  const o: Record<string, string> = {};
  for (const g of GUARDRAIL_FIELDS) o[g.key] = '';
  return o;
}

export function checkCanvasComplete(canvas: Record<string, string>): boolean {
  return CANVAS_SECTIONS.every((sec) =>
    sec.fields.every((f) => (canvas[f.key] ?? '').trim().length > 0),
  );
}

export function checkEvaluateComplete(scores: Record<string, number | null>): boolean {
  return DIMENSIONS.every((d) => d.questions.every((q) => typeof scores[q.id] === 'number'));
}

export function checkGatesComplete(gates: Record<string, GateResult>): boolean {
  return GATES.every((g) => gates[g.id] === 'Pass' || gates[g.id] === 'Fail');
}

export interface AssessmentState {
  step: number;
  canvas: Record<string, string>;
  scores: Record<string, number | null>;
  evidence: Record<string, string>;
  gates: Record<string, GateResult>;
  gateNotes: Record<string, string>;
  currentCosts: Record<string, number>;
  agenticOneTime: Record<string, number>;
  agenticRecurring: Record<string, number>;
  quant: Record<string, { baseline: string; minimum: string; target: string; stretch: string }>;
  qualNotes: Record<string, string>;
  guardrails: Record<string, string>;
  briefNotes: string;
  setStep: (n: number) => void;
  setCanvas: (key: string, value: string) => void;
  setScore: (id: string, value: number | null) => void;
  setEvidence: (id: string, value: string) => void;
  setGate: (id: string, value: GateResult) => void;
  setGateNote: (id: string, value: string) => void;
  setCurrentCost: (key: string, value: number) => void;
  setAgenticOneTime: (key: string, value: number) => void;
  setAgenticRecurring: (key: string, value: number) => void;
  setQuant: (key: string, field: 'baseline' | 'minimum' | 'target' | 'stretch', value: string) => void;
  setQualNote: (key: string, value: string) => void;
  setGuardrail: (key: string, value: string) => void;
  setBriefNotes: (value: string) => void;
  resetAll: () => void;
}

const initial = () => ({
  step: 1,
  canvas: emptyCanvas(),
  scores: emptyScores(),
  evidence: emptyEvidence(),
  gates: emptyGates(),
  gateNotes: emptyGateNotes(),
  currentCosts: emptyNums(CURRENT_COST_LINES),
  agenticOneTime: emptyNums(AGENTIC_COST_LINES),
  agenticRecurring: emptyNums(AGENTIC_COST_LINES),
  quant: emptyQuant(),
  qualNotes: emptyQualNotes(),
  guardrails: emptyGuardrails(),
  briefNotes: '',
});

export const useAssessmentStore = create<AssessmentState>()(
  persist(
    (set) => ({
      ...initial(),
      setStep: (n) => set({ step: Math.min(7, Math.max(1, n)) }),
      setCanvas: (key, value) => set((s) => ({ canvas: { ...s.canvas, [key]: value } })),
      setScore: (id, value) => set((s) => ({ scores: { ...s.scores, [id]: value } })),
      setEvidence: (id, value) => set((s) => ({ evidence: { ...s.evidence, [id]: value } })),
      setGate: (id, value) => set((s) => ({ gates: { ...s.gates, [id]: value } })),
      setGateNote: (id, value) => set((s) => ({ gateNotes: { ...s.gateNotes, [id]: value } })),
      setCurrentCost: (key, value) =>
        set((s) => ({ currentCosts: { ...s.currentCosts, [key]: value } })),
      setAgenticOneTime: (key, value) =>
        set((s) => ({ agenticOneTime: { ...s.agenticOneTime, [key]: value } })),
      setAgenticRecurring: (key, value) =>
        set((s) => ({ agenticRecurring: { ...s.agenticRecurring, [key]: value } })),
      setQuant: (key, field, value) =>
        set((s) => ({
          quant: {
            ...s.quant,
            [key]: { baseline: '', minimum: '', target: '', stretch: '', ...s.quant[key], [field]: value },
          },
        })),
      setQualNote: (key, value) => set((s) => ({ qualNotes: { ...s.qualNotes, [key]: value } })),
      setGuardrail: (key, value) => set((s) => ({ guardrails: { ...s.guardrails, [key]: value } })),
      setBriefNotes: (value) => set({ briefNotes: value }),
      resetAll: () => set(initial()),
    }),
    {
      name: 'webmcp-agentic-feasibility-v2',
      version: 2,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AssessmentState>;
        return {
          ...current,
          ...p,
          canvas: { ...emptyCanvas(), ...(p.canvas ?? {}) },
          scores: { ...emptyScores(), ...(p.scores ?? {}) },
          evidence: { ...emptyEvidence(), ...(p.evidence ?? {}) },
          gates: { ...emptyGates(), ...(p.gates ?? {}) },
          gateNotes: { ...emptyGateNotes(), ...(p.gateNotes ?? {}) },
          currentCosts: { ...emptyNums(CURRENT_COST_LINES), ...(p.currentCosts ?? {}) },
          agenticOneTime: { ...emptyNums(AGENTIC_COST_LINES), ...(p.agenticOneTime ?? {}) },
          agenticRecurring: { ...emptyNums(AGENTIC_COST_LINES), ...(p.agenticRecurring ?? {}) },
          quant: { ...emptyQuant(), ...(p.quant ?? {}) },
          qualNotes: { ...emptyQualNotes(), ...(p.qualNotes ?? {}) },
          guardrails: { ...emptyGuardrails(), ...(p.guardrails ?? {}) },
        };
      },
    },
  ),
);

export function useCanvasComplete(): boolean {
  const canvas = useAssessmentStore((s) => s.canvas);
  return checkCanvasComplete(canvas);
}

export function useEvaluateComplete(): boolean {
  const scores = useAssessmentStore((s) => s.scores);
  return checkEvaluateComplete(scores);
}

export function useGatesComplete(): boolean {
  const gates = useAssessmentStore((s) => s.gates);
  return checkGatesComplete(gates);
}

export function useBriefReady(): boolean {
  return useEvaluateComplete() && useGatesComplete();
}

export function useScoreDerived() {
  const scores = useAssessmentStore((s) => s.scores);
  return computeScores(scores);
}

export function useGateDerived() {
  const gates = useAssessmentStore((s) => s.gates);
  return computeGateStatus(gates);
}

export function useRoiDerived() {
  const currentCosts = useAssessmentStore((s) => s.currentCosts);
  const agenticOneTime = useAssessmentStore((s) => s.agenticOneTime);
  const agenticRecurring = useAssessmentStore((s) => s.agenticRecurring);
  return computeRoi(currentCosts, agenticOneTime, agenticRecurring);
}

export function useRecommendationDerived() {
  const scores = useScoreDerived();
  const gates = useGateDerived();
  return finalRecommendation(scores, gates);
}

export function getAutonomy(canvas: Record<string, string>): AutonomyLevel | '' {
  for (const sec of CANVAS_SECTIONS) {
    for (const f of sec.fields) {
      if (f.autonomy) {
        const v = canvas[f.key];
        if (v === 'Copilot' || v === 'Semi-autonomous' || v === 'Fully autonomous') return v;
      }
    }
  }
  return '';
}
