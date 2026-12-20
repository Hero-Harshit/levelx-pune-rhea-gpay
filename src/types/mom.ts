export type CategoryId =
  | 'snacks'
  | 'food'
  | 'shopping'
  | 'entertainment'
  | 'groceries'
  | 'transport'
  | 'bills'
  | 'health'
  | 'education'
  | 'other';

export type NeedType = 'need' | 'want' | 'unsure';
export type FrequencyType = 'first' | 'weekly' | 'daily';
export type Tone = 'gentle' | 'balanced' | 'strict';
export type CautionLevel = 1 | 2 | 3 | 4 | 5;
export type Verdict = 'good' | 'caution' | 'risk';

/**
 * Data provenance label for every recorded transaction.
 * `connected` is reserved for future authorized integrations and is never
 * created by this standalone local prototype.
 */
export type DataSource = 'sample' | 'manual' | 'connected';

export type AppView = 'overview' | 'demo-pay' | 'check' | 'history' | 'settings';

export type VerdictFilter = 'all' | Verdict;
export type DateRangeFilter = 'all' | '7d' | 'month';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  discretionary: boolean;
  description: string;
}

export interface MomSettings {
  budget: number;
  savingsGoal: number;
  goalName: string;
  tone: Tone;
  caution: CautionLevel;
}

export interface ConsentState {
  /** null = not decided yet (first run), true = opted in, false = paused */
  momEnabled: boolean | null;
  updatedAt: string | null;
}

export interface PurchaseCheckInput {
  merchant: string;
  amount: number;
  category: CategoryId;
  need: NeedType;
  frequency: FrequencyType;
  reason: string;
  alreadyBought: boolean;
}

export interface AssessmentReason {
  id: string;
  title: string;
  detail: string;
  impact: number;
  kind: 'positive' | 'neutral' | 'warning';
}

export interface AssessmentSignals {
  discretionary: boolean;
  budgetRatio: number;
  remainingBefore: number;
  monthUsageBefore: number;
  recentCategoryCount7d: number;
  sameMerchantCount14d: number;
  cautionLevel: CautionLevel;
  threshold: number;
  contextMatches: string[];
}

export interface AssessmentResult {
  assessmentId: string;
  assessmentVersion: string;
  evaluatedAt: string;
  provider: 'local-deterministic';
  merchant: string;
  amount: number;
  category: CategoryId;
  score: number;
  verdict: Verdict;
  message: string;
  detail: string;
  reasons: AssessmentReason[];
  signals: AssessmentSignals;
  input: PurchaseCheckInput;
}

export interface Transaction {
  id: string;
  assessmentId: string;
  assessmentVersion: string;
  merchant: string;
  amount: number;
  category: CategoryId;
  date: string;
  source: DataSource;
  alreadyBought: boolean;
  need: NeedType;
  frequency: FrequencyType;
  note: string;
  risk: number;
  verdict: Verdict;
  message: string;
  reasons: AssessmentReason[];
}

export interface MomState {
  schemaVersion: 2;
  settings: MomSettings;
  consent: ConsentState;
  transactions: Transaction[];
  lastAnalysis: AssessmentResult | null;
}

export interface AdviceRequest {
  verdict: Verdict;
  score: number;
  merchant: string;
  amount: number;
  category: CategoryId;
  tone: Tone;
  goalName: string;
  reason: string;
  contextMatches: string[];
  alreadyBought: boolean;
  discretionary: boolean;
}

export interface AdviceResponse {
  message: string;
  detail: string;
  provider: 'local-deterministic';
}

/**
 * Clean boundary for future secure backend LLM integration.
 * Implementations must keep deterministic local fallback available offline.
 */
export interface AdviceProvider {
  readonly id: 'local-deterministic';
  generateAdvice(request: AdviceRequest): AdviceResponse;
}

export interface MonthlySummary {
  spentThisMonth: number;
  remainingBudget: number;
  budgetUsedPercent: number;
  transactionCountThisMonth: number;
  impulseWatchAmount: number;
  impulseWatchCount: number;
  pauseCount: number;
  savingsTarget: number;
  projectedSavings: number;
  savingsProgressPercent: number;
}

export interface WeeklyInsight {
  id: string;
  tone: 'info' | 'positive' | 'caution';
  text: string;
}

export interface QuickIntentPreset {
  id: string;
  label: string;
  subtitle: string;
  input: PurchaseCheckInput;
}
