import {
  BANDS,
  DIMENSIONS,
  GATES,
  type GateDef,
} from '../data/framework';

export type GateResult = 'Pass' | 'Fail' | '';

export interface DimensionScore {
  id: string;
  title: string;
  weight: number;
  average: number | null;
  weighted: number | null;
  answered: number;
  total: number;
}

export interface ScoreResult {
  dimensions: DimensionScore[];
  composite: number | null;
  band: (typeof BANDS)[number] | null;
  allScored: boolean;
}

export interface RoiResult {
  totalCurrentAnnualCost: number;
  oneTimeInvestment: number;
  totalNewAnnualOperatingCost: number;
  netAnnualBenefit: number;
  paybackMonths: number | null;
  year1Roi: number | null;
  npv3: number | null;
}

export interface GateStatus {
  incomplete: boolean;
  blocked: boolean;
  allPass: boolean;
  failed: GateDef[];
}

export function averageScores(scores: Record<string, number | null | undefined>): number | null {
  const vals = Object.values(scores).filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (vals.length === 0) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
}

export function computeScores(
  answers: Record<string, number | null | undefined>,
): ScoreResult {
  const dimensions: DimensionScore[] = DIMENSIONS.map((d) => {
    const dimAnswers: Record<string, number | null | undefined> = {};
    for (const q of d.questions) {
      dimAnswers[q.id] = answers[q.id];
    }
    const answered = d.questions.filter((q) => typeof answers[q.id] === 'number').length;
    const avg = answered === d.questions.length ? averageScores(dimAnswers) : answered === 0 ? null : averageScores(
      Object.fromEntries(
        d.questions
          .filter((q) => typeof answers[q.id] === 'number')
          .map((q) => [q.id, answers[q.id]]),
      ),
    );
    // Dimension average only when ALL questions scored (Excel COUNT behavior for presentation)
    const completeAvg =
      answered === d.questions.length
        ? averageScores(
            Object.fromEntries(d.questions.map((q) => [q.id, answers[q.id]])),
          )
        : null;
    const weighted =
      completeAvg != null ? Math.round(completeAvg * d.weight * 100) / 100 : null;
    return {
      id: d.id,
      title: d.title,
      weight: d.weight,
      average: completeAvg,
      weighted,
      answered,
      total: d.questions.length,
    };
  });

  const allScored = dimensions.every((d) => d.answered === d.total);
  let composite: number | null = null;
  if (allScored) {
    composite =
      Math.round(
        dimensions.reduce((sum, d) => sum + (d.average ?? 0) * d.weight, 0) * 100,
      ) / 100;
  }

  let band: (typeof BANDS)[number] | null = null;
  if (composite != null) {
    band =
      BANDS.find((b) => composite! >= b.min && composite! <= b.max + 0.0001) ??
      (composite >= 4 ? BANDS[0] : BANDS[BANDS.length - 1]);
    // Handle exact 5.0 and edge: band max for strong is 5.0; conditional 3.0-3.99
    if (composite >= 4.0) band = BANDS[0];
    else if (composite >= 3.0) band = BANDS[1];
    else if (composite >= 2.0) band = BANDS[2];
    else band = BANDS[3];
  }

  return { dimensions, composite, band, allScored };
}

export function computeGateStatus(results: Record<string, GateResult>): GateStatus {
  const failed: GateDef[] = [];
  let incomplete = false;
  for (const g of GATES) {
    const r = results[g.id] ?? '';
    if (!r) incomplete = true;
    else if (r === 'Fail') failed.push(g);
  }
  return {
    incomplete,
    blocked: failed.length > 0,
    allPass: !incomplete && failed.length === 0,
    failed,
  };
}

export function computeRoi(
  currentCosts: Record<string, number>,
  agenticOneTime: Record<string, number>,
  agenticRecurring: Record<string, number>,
): RoiResult {
  const sum = (o: Record<string, number>) =>
    Object.values(o).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);

  const totalCurrentAnnualCost = sum(currentCosts);
  const oneTimeInvestment = sum(agenticOneTime);
  const totalNewAnnualOperatingCost = sum(agenticRecurring);
  const netAnnualBenefit = totalCurrentAnnualCost - totalNewAnnualOperatingCost;

  const paybackMonths =
    netAnnualBenefit > 0 ? Math.round((oneTimeInvestment / netAnnualBenefit) * 12 * 10) / 10 : null;
  const year1Roi =
    oneTimeInvestment > 0
      ? Math.round(((netAnnualBenefit - oneTimeInvestment) / oneTimeInvestment) * 1000) / 1000
      : null;
  const npv3 =
    Math.round(
      (netAnnualBenefit / 1.1 +
        netAnnualBenefit / 1.1 ** 2 +
        netAnnualBenefit / 1.1 ** 3 -
        oneTimeInvestment) *
        100,
    ) / 100;

  return {
    totalCurrentAnnualCost,
    oneTimeInvestment,
    totalNewAnnualOperatingCost,
    netAnnualBenefit,
    paybackMonths,
    year1Roi,
    npv3,
  };
}

export type FinalRecommendation =
  | { kind: 'hold'; reason: string }
  | { kind: 'incomplete'; reason: string }
  | { kind: 'band'; label: string; detail: string; composite: number };

export function finalRecommendation(
  scores: ScoreResult,
  gates: GateStatus,
): FinalRecommendation {
  if (gates.blocked) {
    return {
      kind: 'hold',
      reason: `HOLD — failed gate(s): ${gates.failed.map((g) => g.id).join(', ')}`,
    };
  }
  if (gates.incomplete) {
    return { kind: 'incomplete', reason: 'Complete all hard gates before presenting a recommendation.' };
  }
  if (!scores.allScored || scores.composite == null || !scores.band) {
    return { kind: 'incomplete', reason: 'Score every assessment question before presenting a recommendation.' };
  }
  return {
    kind: 'band',
    label: scores.band.label,
    detail: scores.band.detail,
    composite: scores.composite,
  };
}

export function formatMoney(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatPct(n: number): string {
  return `${Math.round(n * 1000) / 10}%`;
}
