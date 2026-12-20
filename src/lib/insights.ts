import { getCategoryMeta } from '../constants/categories';
import { formatINR } from './format';
import type { CategoryId, MomSettings, MonthlySummary, Transaction, WeeklyInsight } from '../types/mom';

const DAY_MS = 86_400_000;

export function getMonthStartMs(now: number = Date.now()): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

export function getMonthlySummary(
  transactions: Transaction[],
  settings: MomSettings,
  now: number = Date.now()
): MonthlySummary {
  const monthStart = getMonthStartMs(now);
  const thisMonth = transactions.filter((tx) => new Date(tx.date).getTime() >= monthStart);

  const spentThisMonth = thisMonth.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const budget = Math.max(0, Number(settings.budget) || 0);
  const remainingBudget = budget - spentThisMonth;
  const budgetUsedPercent = budget > 0 ? Math.min(100, Math.max(0, Math.round((spentThisMonth / budget) * 100))) : 100;

  const impulseItems = thisMonth.filter((tx) => tx.verdict === 'risk');
  const pauseItems = thisMonth.filter((tx) => tx.verdict === 'caution');

  const savingsTarget = Math.max(0, Number(settings.savingsGoal) || 0);
  const projectedSavings = Math.max(0, remainingBudget);
  const savingsProgressPercent =
    savingsTarget > 0 ? Math.min(100, Math.max(0, Math.round((projectedSavings / savingsTarget) * 100))) : 0;

  return {
    spentThisMonth,
    remainingBudget,
    budgetUsedPercent,
    transactionCountThisMonth: thisMonth.length,
    impulseWatchAmount: impulseItems.reduce((sum, tx) => sum + Number(tx.amount || 0), 0),
    impulseWatchCount: impulseItems.length,
    pauseCount: pauseItems.length,
    savingsTarget,
    projectedSavings,
    savingsProgressPercent,
  };
}

/**
 * Emits factual insights ONLY when backed by recorded transactions.
 */
export function getWeeklyInsights(
  transactions: Transaction[],
  now: number = Date.now()
): WeeklyInsight[] {
  const recent = transactions.filter((tx) => {
    const age = now - new Date(tx.date).getTime();
    return age >= -DAY_MS && age <= 7 * DAY_MS;
  });

  if (recent.length === 0) return [];

  const insights: WeeklyInsight[] = [];

  const byCategory = new Map<CategoryId, { count: number; total: number }>();
  for (const tx of recent) {
    const current = byCategory.get(tx.category) ?? { count: 0, total: 0 };
    byCategory.set(tx.category, {
      count: current.count + 1,
      total: current.total + Number(tx.amount || 0),
    });
  }

  let topDiscretionary: { id: CategoryId; count: number; total: number } | null = null;
  for (const [id, data] of byCategory.entries()) {
    if (!getCategoryMeta(id).discretionary) continue;
    if (!topDiscretionary || data.total > topDiscretionary.total) {
      topDiscretionary = { id, ...data };
    }
  }

  if (topDiscretionary) {
    const meta = getCategoryMeta(topDiscretionary.id);
    const label = topDiscretionary.count === 1 ? 'purchase' : 'purchases';
    insights.push({
      id: `cat-week-${topDiscretionary.id}`,
      tone: topDiscretionary.count >= 2 ? 'caution' : 'info',
      text: `You logged ${topDiscretionary.count} ${meta.label.toLowerCase()} ${label} (${formatINR(topDiscretionary.total)}) in the last 7 days.`,
    });
  }

  const flagged = recent.filter((tx) => tx.verdict === 'risk' || tx.verdict === 'caution').length;
  const okay = recent.filter((tx) => tx.verdict === 'good').length;

  if (okay > 0 && flagged === 0) {
    insights.push({
      id: 'all-okay-week',
      tone: 'positive',
      text: `All ${okay} recorded purchase${okay === 1 ? '' : 's'} this week looked okay.`,
    });
  } else if (flagged > 0) {
    insights.push({
      id: 'flagged-week',
      tone: 'info',
      text: `Mom suggested pausing on ${flagged} of ${recent.length} purchase${recent.length === 1 ? '' : 's'} logged this week.`,
    });
  }

  return insights.slice(0, 3);
}
