import { getCategoryMeta } from '../constants/categories';
import { ASSESSMENT_VERSION } from '../constants/defaults';
import { createId, formatINR } from './format';
import { defaultAdviceProvider } from './personality';
import type {
  AdviceProvider,
  AssessmentReason,
  AssessmentResult,
  CautionLevel,
  MomSettings,
  PurchaseCheckInput,
  Transaction,
  Verdict,
} from '../types/mom';

const DAY_MS = 86_400_000;

interface ContextRule {
  id: string;
  label: string;
  keywords: RegExp;
  impact: number;
  kind: 'positive' | 'warning';
  detail: string;
}

const CONTEXT_RULES: ContextRule[] = [
  {
    id: 'ctx-urgent-essential',
    label: 'Emergency or essential need',
    keywords: /\b(emergency|urgent|doctor|hospital|medicine|prescription|medical|exam|tuition|rent|repair|broken|electricity|water)\b/i,
    impact: -22,
    kind: 'positive',
    detail: 'You described an urgent or practical necessity — Mom weights your context higher than generic rules.',
  },
  {
    id: 'ctx-social-hosting',
    label: 'Hosting or planned occasion',
    keywords: /\b(friends|family|hosting|guest|guests|party|birthday|gift|anniversary|celebration|festival|parents|team)\b/i,
    impact: -16,
    kind: 'positive',
    detail: 'Sharing or celebrating with others adds real context that reduces impulse risk.',
  },
  {
    id: 'ctx-practical-day',
    label: 'Practical meal or work context',
    keywords: /\b(skipped lunch|skipped breakfast|skipped dinner|no food|hungry|late shift|overtime|office|work|study|commute|travel|restock)\b/i,
    impact: -12,
    kind: 'positive',
    detail: 'You gave a concrete, practical reason for buying right now.',
  },
  {
    id: 'ctx-impulse-cue',
    label: 'Impulse trigger mentioned',
    keywords: /\b(bored|stressed|late night|flash sale|sale|scrolling|craving|just saw|mood|randomly|FOMO)\b/i,
    impact: 10,
    kind: 'warning',
    detail: 'You noted a mood or trigger that commonly leads to quick, unplanned orders.',
  },
];

function getMonthStart(now: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

function getCautionOffset(caution: CautionLevel): number {
  return (caution - 3) * 6;
}

function getVerdictThreshold(caution: CautionLevel): number {
  if (caution === 5) return 36;
  if (caution === 4) return 44;
  if (caution === 2) return 60;
  if (caution === 1) return 68;
  return 52;
}

export interface EvaluationContext {
  settings: MomSettings;
  transactions: Transaction[];
  now?: number;
  provider?: AdviceProvider;
}

/**
 * Pure, explainable, unit-testable purchase assessment engine.
 * Note: `settings.tone` intentionally never affects `score` or `verdict`;
 * it only changes the wording produced by `AdviceProvider`.
 */
export function evaluatePurchase(
  input: PurchaseCheckInput,
  context: EvaluationContext
): AssessmentResult {
  const now = context.now ?? Date.now();
  const provider = context.provider ?? defaultAdviceProvider;
  const { settings, transactions } = context;

  const merchant = input.merchant.trim();
  const reasonText = input.reason.trim();
  const amount = Number(input.amount);
  const categoryMeta = getCategoryMeta(input.category);
  const discretionary = categoryMeta.discretionary;

  const monthStart = getMonthStart(now);
  const spentThisMonth = transactions
    .filter((tx) => new Date(tx.date).getTime() >= monthStart)
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const budget = Math.max(0, Number(settings.budget) || 0);
  const remainingBefore = budget - spentThisMonth;
  const monthUsageBefore = budget > 0 ? spentThisMonth / budget : 1;
  const budgetRatio = budget > 0 ? amount / budget : 1;

  const recentCategoryCount7d = transactions.filter(
    (tx) =>
      tx.category === input.category &&
      now - new Date(tx.date).getTime() <= 7 * DAY_MS &&
      now - new Date(tx.date).getTime() >= -DAY_MS
  ).length;

  const normalizedMerchant = merchant.toLowerCase();
  const sameMerchantCount14d = transactions.filter(
    (tx) =>
      tx.merchant.trim().toLowerCase() === normalizedMerchant &&
      now - new Date(tx.date).getTime() <= 14 * DAY_MS &&
      now - new Date(tx.date).getTime() >= -DAY_MS
  ).length;

  const cautionOffset = getCautionOffset(settings.caution);
  let rawScore = 16 + cautionOffset;
  const reasons: AssessmentReason[] = [];

  if (discretionary) {
    rawScore += 18;
    reasons.push({
      id: 'cat-discretionary',
      title: 'Discretionary category',
      detail: `${categoryMeta.label} is usually a flexible spend rather than a fixed essential.`,
      impact: 18,
      kind: 'warning',
    });
  } else {
    rawScore -= 18;
    reasons.push({
      id: 'cat-essential',
      title: 'Essential category',
      detail: `${categoryMeta.label} is treated as practical spending and is not casually discouraged.`,
      impact: -18,
      kind: 'positive',
    });
  }

  if (input.need === 'want') {
    rawScore += 16;
    reasons.push({
      id: 'intent-want',
      title: 'You marked this as a want',
      detail: 'Enjoying wants is totally fine — Mom simply checks how it fits your budget and goal.',
      impact: 16,
      kind: 'warning',
    });
  } else if (input.need === 'need') {
    rawScore -= 12;
    reasons.push({
      id: 'intent-need',
      title: 'You marked this as a need',
      detail: 'Mom respects your assessment of need while keeping an eye on remaining budget.',
      impact: -12,
      kind: 'positive',
    });
  }

  // User-supplied context carries higher weight than generic heuristics.
  const contextMatches: string[] = [];
  if (reasonText) {
    for (const rule of CONTEXT_RULES) {
      if (rule.keywords.test(reasonText)) {
        rawScore += rule.impact;
        contextMatches.push(rule.label);
        reasons.push({
          id: rule.id,
          title: rule.label,
          detail: rule.detail,
          impact: rule.impact,
          kind: rule.kind,
        });
      }
    }
  }

  // Amount relative to monthly budget — scaled down for essential purchases so high amount alone
  // does not automatically look like impulse spending.
  if (budgetRatio >= 0.2) {
    const impact = discretionary ? 20 : 8;
    rawScore += impact;
    reasons.push({
      id: 'budget-share-high',
      title: discretionary ? 'Large slice of your budget' : 'Notable essential expense',
      detail: `This purchase is about ${Math.round(budgetRatio * 100)}% of your ${formatINR(budget)} monthly plan.`,
      impact,
      kind: discretionary ? 'warning' : 'neutral',
    });
  } else if (budgetRatio >= 0.08) {
    const impact = discretionary ? 10 : 4;
    rawScore += impact;
    reasons.push({
      id: 'budget-share-mod',
      title: 'Noticeable share of budget',
      detail: `This is roughly ${Math.round(budgetRatio * 100)}% of your monthly recorded budget.`,
      impact,
      kind: discretionary ? 'warning' : 'neutral',
    });
  }

  // Remaining budget check
  if (amount > Math.max(remainingBefore, 0)) {
    const impact = discretionary ? 26 : 10;
    rawScore += impact;
    reasons.push({
      id: 'over-remaining',
      title: 'Exceeds remaining recorded budget',
      detail: `You have ${formatINR(Math.max(remainingBefore, 0))} left in your monthly plan before this purchase.`,
      impact,
      kind: discretionary ? 'warning' : 'neutral',
    });
  } else if (remainingBefore > 0 && amount > remainingBefore * 0.5 && discretionary) {
    rawScore += 12;
    reasons.push({
      id: 'high-remaining-share',
      title: 'Uses over half of what is left',
      detail: `Leaves about ${formatINR(remainingBefore - amount)} remaining in this month's plan.`,
      impact: 12,
      kind: 'warning',
    });
  }

  // Recent same-category activity
  if (recentCategoryCount7d >= 3) {
    const impact = discretionary ? 18 : 4;
    rawScore += impact;
    reasons.push({
      id: 'repeat-category-high',
      title: 'Repeated category spending',
      detail: `You logged ${recentCategoryCount7d} ${categoryMeta.label.toLowerCase()} purchases in the last 7 days.`,
      impact,
      kind: discretionary ? 'warning' : 'neutral',
    });
  } else if (recentCategoryCount7d >= 1 && discretionary) {
    rawScore += 8;
    reasons.push({
      id: 'repeat-category-some',
      title: 'Recent similar purchase',
      detail: `You already logged ${recentCategoryCount7d} ${categoryMeta.label.toLowerCase()} purchase(s) in the last 7 days.`,
      impact: 8,
      kind: 'warning',
    });
  }

  // Same merchant frequency
  if (sameMerchantCount14d >= 1 && discretionary) {
    rawScore += 8;
    reasons.push({
      id: 'repeat-merchant',
      title: 'Repeat visit to same merchant',
      detail: `You already logged ${sameMerchantCount14d} order(s) at ${merchant} in the last 14 days.`,
      impact: 8,
      kind: 'warning',
    });
  }

  // Stated purchase frequency
  if (input.frequency === 'daily' && discretionary) {
    rawScore += 12;
    reasons.push({
      id: 'freq-daily',
      title: 'Almost daily habit',
      detail: 'Frequent small discretionary buys can quietly add up over a month.',
      impact: 12,
      kind: 'warning',
    });
  } else if (input.frequency === 'weekly' && discretionary) {
    rawScore += 5;
    reasons.push({
      id: 'freq-weekly',
      title: 'Regular habit',
      detail: 'You marked this as something you buy a few times a week.',
      impact: 5,
      kind: 'warning',
    });
  } else if (input.frequency === 'first' && !discretionary) {
    rawScore -= 4;
    reasons.push({
      id: 'freq-first-essential',
      title: 'Occasional essential spend',
      detail: 'Infrequent necessary expenses are usually easy to plan around.',
      impact: -4,
      kind: 'positive',
    });
  }

  // Overall month utilization
  if (monthUsageBefore >= 0.85 && discretionary) {
    rawScore += 12;
    reasons.push({
      id: 'month-near-limit',
      title: 'Monthly budget nearly used',
      detail: `You have already logged ${Math.round(monthUsageBefore * 100)}% of your monthly budget.`,
      impact: 12,
      kind: 'warning',
    });
  }

  // Savings goal trade-off (discretionary only)
  if (settings.savingsGoal > 0 && discretionary && amount >= settings.savingsGoal * 0.12) {
    rawScore += 8;
    reasons.push({
      id: 'savings-tradeoff',
      title: 'Savings goal trade-off',
      detail: `This equals roughly ${Math.round((amount / settings.savingsGoal) * 100)}% of your ${formatINR(settings.savingsGoal)} target for “${settings.goalName}”.`,
      impact: 8,
      kind: 'warning',
    });
  }

  if (cautionOffset !== 0) {
    reasons.push({
      id: 'caution-setting',
      title: cautionOffset > 0 ? 'Higher caution preference' : 'Relaxed caution preference',
      detail: `Your caution slider (level ${settings.caution}/5) adjusted the baseline by ${cautionOffset > 0 ? `+${cautionOffset}` : cautionOffset} points.`,
      impact: cautionOffset,
      kind: cautionOffset > 0 ? 'neutral' : 'positive',
    });
  }

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const threshold = getVerdictThreshold(settings.caution);
  const verdict: Verdict =
    score >= threshold + 14 ? 'risk' : score >= threshold - 12 ? 'caution' : 'good';

  const advice = provider.generateAdvice({
    verdict,
    score,
    merchant,
    amount,
    category: input.category,
    tone: settings.tone,
    goalName: settings.goalName,
    reason: reasonText,
    contextMatches,
    alreadyBought: input.alreadyBought,
    discretionary,
  });

  return {
    assessmentId: createId('asmt'),
    assessmentVersion: ASSESSMENT_VERSION,
    evaluatedAt: new Date(now).toISOString(),
    provider: advice.provider,
    merchant,
    amount,
    category: input.category,
    score,
    verdict,
    message: advice.message,
    detail: advice.detail,
    reasons,
    signals: {
      discretionary,
      budgetRatio,
      remainingBefore,
      monthUsageBefore,
      recentCategoryCount7d,
      sameMerchantCount14d,
      cautionLevel: settings.caution,
      threshold,
      contextMatches,
    },
    input: {
      ...input,
      merchant,
      reason: reasonText,
      amount,
    },
  };
}
