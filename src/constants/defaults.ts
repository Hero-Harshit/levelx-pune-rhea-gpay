import type { CautionLevel, MomSettings } from '../types/mom';

export const STORAGE_KEY = 'mom-ai-gpay-prototype-v2';
export const ASSESSMENT_VERSION = '2.0.0';

export const LIMITS = {
  merchantMaxLength: 60,
  reasonMaxLength: 180,
  goalNameMaxLength: 50,
  amountMin: 1,
  amountMax: 10_000_000,
  budgetMin: 1,
  budgetMax: 100_000_000,
  savingsMin: 0,
  savingsMax: 100_000_000,
} as const;

export const DEFAULT_SETTINGS: MomSettings = {
  budget: 12000,
  savingsGoal: 3000,
  goalName: 'New laptop fund',
  tone: 'balanced',
  caution: 3,
};

export const CAUTION_LABELS: Record<CautionLevel, string> = {
  1: 'Very relaxed',
  2: 'Relaxed',
  3: 'Balanced',
  4: 'Cautious',
  5: 'Very cautious',
};
