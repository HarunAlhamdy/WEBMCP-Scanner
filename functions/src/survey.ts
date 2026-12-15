/**
 * VibeCode Survey API helpers (named Firestore DB).
 */
import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { z } from 'zod';

export const SURVEY_FIRESTORE_DB = 'ai-studio-192ce676-c264-476b-924e-729c21e5762f';
const SURVEY_RATE_PATH = 'webmcp/ratelimit';
const SURVEY_SUBMIT_MAX = 8;
const SURVEY_SUBMIT_WINDOW_MS = 60 * 60 * 1000;

/** Choice questions used for public aggregates (id + options). Keep in sync with VibeCode-Survey questions. */
export const SURVEY_CHOICE_QUESTIONS: { id: number; text: string; type: 'single' | 'multiple' | 'dropdown'; options: string[] }[] = [
  { id: 1, type: 'single', text: 'What is your primary role or level of seniority?', options: ['C-Level (CTO, CIO, CISO)', 'VP / Head of Department', 'Director / Senior Manager', 'Team Lead / Engineering Manager', 'Individual Contributor / Architect'] },
  { id: 2, type: 'single', text: 'Company size (number of employees):', options: ['Less than 25', '26–100', '101–500', '501–1,000', 'Over 1,000'] },
  { id: 3, type: 'single', text: 'Type of organization:', options: ['Private company', 'Publicly listed company', 'Government / public sector', 'Nonprofit', 'Other'] },
  { id: 31, type: 'dropdown', text: 'Country', options: [] }, // free dropdown — track country counts separately
];

const SurveySubmitSchema = z.object({
  answers: z.record(z.union([z.string(), z.number(), z.array(z.string()), z.null()])).refine(
    (obj) => Object.keys(obj).length > 0 && Object.keys(obj).length <= 80,
    { message: 'Invalid answers payload' }
  ),
  feedback: z.string().max(10000).optional(),
  ref: z.string().max(120).optional(),
});

function surveyDb() {
  return getFirestore(admin.app(), SURVEY_FIRESTORE_DB);
}

function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 32);
}

export async function checkSurveySubmitRateLimit(ip: string, rtdb: admin.database.Database): Promise<boolean> {
  const ref = rtdb.ref(`${SURVEY_RATE_PATH}/${hashIp(ip + ':survey_submit')}`);
  const result = await ref.transaction((cur) => {
    const now = Date.now();
    const data = cur ?? { count: 0, windowStart: now };
    const windowStart = typeof data.windowStart === 'number' ? data.windowStart : now;
    const count = typeof data.count === 'number' ? data.count : 0;
    if (now - windowStart >= SURVEY_SUBMIT_WINDOW_MS) {
      return { count: 1, windowStart: now };
    }
    if (count >= SURVEY_SUBMIT_MAX) return undefined;
    return { count: count + 1, windowStart };
  });
  return result.committed;
}

function normalizeAnswers(raw: Record<string, unknown>): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'string') {
      const t = v.trim();
      if (t.length > 8000) throw new Error('Answer too long');
      if (t) out[k] = t;
    } else if (typeof v === 'number') {
      out[k] = String(v);
    } else if (Array.isArray(v)) {
      const arr = v.filter((x) => typeof x === 'string').map((x) => String(x).trim()).filter(Boolean).slice(0, 20);
      if (arr.length) out[k] = arr;
    }
  }
  return out;
}

export async function submitSurveyResponse(
  body: unknown,
  ip: string,
  rtdb: admin.database.Database
): Promise<{ id: string }> {
  const allowed = await checkSurveySubmitRateLimit(ip, rtdb);
  if (!allowed) {
    const err = new Error('RATE_LIMIT');
    throw err;
  }

  const parsed = SurveySubmitSchema.safeParse(body);
  if (!parsed.success) {
    const err = new Error('INVALID');
    throw err;
  }

  let answers: Record<string, string | string[]>;
  try {
    answers = normalizeAnswers(parsed.data.answers as Record<string, unknown>);
  } catch {
    const err = new Error('INVALID');
    throw err;
  }

  const firestore = surveyDb();
  const payload: Record<string, unknown> = {
    answers: JSON.stringify(answers),
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    source: 'api',
  };
  if (parsed.data.ref) payload.ref = parsed.data.ref.slice(0, 120);

  const docRef = await firestore.collection('survey_responses').add(payload);

  if (parsed.data.feedback?.trim()) {
    await firestore.collection('survey_feedback').doc(docRef.id).set({
      feedback: parsed.data.feedback.trim().slice(0, 10000),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  await updatePublicAggregates(answers);

  return { id: docRef.id };
}

async function updatePublicAggregates(answers: Record<string, string | string[]>): Promise<void> {
  const firestore = surveyDb();
  const statsRef = firestore.collection('survey_meta').doc('public_stats');

  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(statsRef);
    const cur = (snap.exists ? snap.data() : {}) as Record<string, any>;
    const choiceCounts: Record<string, Record<string, number>> = { ...(cur.choiceCounts || {}) };
    const countries: Record<string, number> = { ...(cur.countries || {}) };
    let participantCount = typeof cur.participantCount === 'number' ? cur.participantCount : 0;
    participantCount += 1;

    for (const [qid, val] of Object.entries(answers)) {
      if (qid === '31') {
        const country = Array.isArray(val) ? val[0] : val;
        if (typeof country === 'string' && country.length > 0 && country.length < 80) {
          countries[country] = (countries[country] || 0) + 1;
        }
        continue;
      }
      const values = Array.isArray(val) ? val : [val];
      if (!choiceCounts[qid]) choiceCounts[qid] = {};
      for (const v of values) {
        if (typeof v !== 'string' || v.length > 200) continue;
        // Skip long open-text from aggregate option buckets
        if (v.length > 120) continue;
        choiceCounts[qid][v] = (choiceCounts[qid][v] || 0) + 1;
      }
    }

    tx.set(
      statsRef,
      {
        participantCount,
        countries,
        countriesCount: Object.keys(countries).length,
        choiceCounts,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  });
}

export async function getPublicSurveyStats(): Promise<{
  participantCount: number;
  countriesCount: number;
  updatedAt: string | null;
  charts: { questionId: number; text: string; type: string; data: { name: string; value: number }[] }[];
}> {
  const firestore = surveyDb();
  const snap = await firestore.collection('survey_meta').doc('public_stats').get();
  const cur = (snap.exists ? snap.data() : {}) as Record<string, any>;
  const choiceCounts: Record<string, Record<string, number>> = cur.choiceCounts || {};
  const participantCount = typeof cur.participantCount === 'number' ? cur.participantCount : 0;
  const countriesCount = typeof cur.countriesCount === 'number' ? cur.countriesCount : Object.keys(cur.countries || {}).length;

  // Build charts from QUESTIONS that have option tallies (top answers)
  const charts: { questionId: number; text: string; type: string; data: { name: string; value: number }[] }[] = [];
  for (const [qid, bucket] of Object.entries(choiceCounts)) {
    const idNum = parseInt(qid, 10);
    if (!Number.isFinite(idNum) || idNum === 31) continue;
    const entries = Object.entries(bucket)
      .map(([name, value]) => ({ name: name.length > 48 ? name.slice(0, 45) + '…' : name, value: Number(value) || 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
    if (entries.length === 0) continue;
    charts.push({
      questionId: idNum,
      text: `Question ${idNum}`,
      type: 'single',
      data: entries,
    });
  }
  charts.sort((a, b) => a.questionId - b.questionId);

  const updatedAt =
    cur.updatedAt && typeof cur.updatedAt.toDate === 'function'
      ? cur.updatedAt.toDate().toISOString()
      : null;

  return { participantCount, countriesCount, updatedAt, charts };
}

export function publicAggregatesToCsv(stats: Awaited<ReturnType<typeof getPublicSurveyStats>>): string {
  const lines = ['questionId,option,count'];
  for (const chart of stats.charts) {
    for (const row of chart.data) {
      const name = `"${row.name.replace(/"/g, '""')}"`;
      lines.push(`${chart.questionId},${name},${row.value}`);
    }
  }
  lines.push('');
  lines.push(`participantCount,,${stats.participantCount}`);
  lines.push(`countriesCount,,${stats.countriesCount}`);
  return lines.join('\n');
}
