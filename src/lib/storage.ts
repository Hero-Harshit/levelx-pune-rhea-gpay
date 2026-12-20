import { CATEGORIES } from '../constants/categories';
import { ASSESSMENT_VERSION, DEFAULT_SETTINGS, STORAGE_KEY } from '../constants/defaults';
import { createEmptyState, createSampleState } from '../constants/seedData';
import type {
  CautionLevel,
  CategoryId,
  DataSource,
  FrequencyType,
  MomSettings,
  MomState,
  NeedType,
  Tone,
  Transaction,
  Verdict,
} from '../types/mom';

export interface LoadResult {
  state: MomState;
  warning: string | null;
}

const VALID_TONES = new Set<Tone>(['gentle', 'balanced', 'strict']);
const VALID_VERDICTS = new Set<Verdict>(['good', 'caution', 'risk']);
const VALID_NEEDS = new Set<NeedType>(['need', 'want', 'unsure']);
const VALID_FREQ = new Set<FrequencyType>(['first', 'weekly', 'daily']);
const VALID_SOURCES = new Set<DataSource>(['sample', 'manual', 'connected']);

function clampCaution(value: unknown): CautionLevel {
  const n = Math.round(Number(value));
  if (n >= 1 && n <= 5) return n as CautionLevel;
  return DEFAULT_SETTINGS.caution;
}

function sanitizeSettings(raw: unknown): MomSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const s = raw as Record<string, unknown>;
  const budget = Number(s.budget);
  const savingsGoal = Number(s.savingsGoal);
  const tone = typeof s.tone === 'string' && VALID_TONES.has(s.tone as Tone) ? (s.tone as Tone) : DEFAULT_SETTINGS.tone;
  const goalName = typeof s.goalName === 'string' && s.goalName.trim() ? s.goalName.trim().slice(0, 50) : DEFAULT_SETTINGS.goalName;

  return {
    budget: Number.isFinite(budget) && budget > 0 ? budget : DEFAULT_SETTINGS.budget,
    savingsGoal: Number.isFinite(savingsGoal) && savingsGoal >= 0 ? savingsGoal : DEFAULT_SETTINGS.savingsGoal,
    goalName,
    tone,
    caution: clampCaution(s.caution),
  };
}

function sanitizeTransaction(raw: unknown): Transaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || typeof t.merchant !== 'string') return null;
  const amount = Number(t.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const category =
    typeof t.category === 'string' && t.category in CATEGORIES ? (t.category as CategoryId) : 'other';
  const verdict =
    typeof t.verdict === 'string' && VALID_VERDICTS.has(t.verdict as Verdict) ? (t.verdict as Verdict) : 'caution';
  const source =
    typeof t.source === 'string' && VALID_SOURCES.has(t.source as DataSource) ? (t.source as DataSource) : 'manual';
  const need =
    typeof t.need === 'string' && VALID_NEEDS.has(t.need as NeedType) ? (t.need as NeedType) : 'unsure';
  const frequency =
    typeof t.frequency === 'string' && VALID_FREQ.has(t.frequency as FrequencyType)
      ? (t.frequency as FrequencyType)
      : 'first';

  const dateStr = typeof t.date === 'string' && !Number.isNaN(new Date(t.date).getTime())
    ? t.date
    : new Date().toISOString();

  const riskNum = Number(t.risk);
  const reasons = Array.isArray(t.reasons)
    ? t.reasons.filter(
        (r): r is Transaction['reasons'][number] =>
          Boolean(r) &&
          typeof r === 'object' &&
          typeof (r as { title?: unknown }).title === 'string' &&
          typeof (r as { detail?: unknown }).detail === 'string'
      )
    : [];

  return {
    id: t.id,
    assessmentId: typeof t.assessmentId === 'string' ? t.assessmentId : t.id,
    assessmentVersion: typeof t.assessmentVersion === 'string' ? t.assessmentVersion : ASSESSMENT_VERSION,
    merchant: t.merchant.slice(0, 60),
    amount,
    category,
    date: dateStr,
    source,
    alreadyBought: typeof t.alreadyBought === 'boolean' ? t.alreadyBought : true,
    need,
    frequency,
    note: typeof t.note === 'string' ? t.note.slice(0, 180) : '',
    risk: Number.isFinite(riskNum) ? Math.max(0, Math.min(100, Math.round(riskNum))) : 50,
    verdict,
    message: typeof t.message === 'string' ? t.message : '',
    reasons,
  };
}

export function loadState(): LoadResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createSampleState(), warning: null };
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return {
        state: createSampleState(),
        warning: 'Saved data looked unreadable, so sample data was restored.',
      };
    }

    const obj = parsed as Record<string, unknown>;
    const rawTx = Array.isArray(obj.transactions) ? obj.transactions : [];
    const transactions = rawTx.map(sanitizeTransaction).filter((tx): tx is Transaction => tx !== null);

    const rawConsent = obj.consent && typeof obj.consent === 'object'
      ? (obj.consent as Record<string, unknown>)
      : {};
    const momEnabled =
      typeof rawConsent.momEnabled === 'boolean' ? rawConsent.momEnabled : null;
    const updatedAt = typeof rawConsent.updatedAt === 'string' ? rawConsent.updatedAt : null;

    return {
      state: {
        schemaVersion: 2,
        settings: sanitizeSettings(obj.settings),
        consent: { momEnabled, updatedAt },
        transactions,
        lastAnalysis:
          obj.lastAnalysis && typeof obj.lastAnalysis === 'object'
            ? (obj.lastAnalysis as MomState['lastAnalysis'])
            : null,
      },
      warning: null,
    };
  } catch {
    return {
      state: createSampleState(),
      warning: 'Could not read saved browser storage. Running with fresh sample data.',
    };
  }
}

export function saveState(state: MomState): { ok: true } | { ok: false; error: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not save changes to browser storage. Changes apply only for this session.',
    };
  }
}

export { createEmptyState, createSampleState };
