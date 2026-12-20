import { describe, expect, it } from 'vitest';
import { ASSESSMENT_VERSION, DEFAULT_SETTINGS } from '../../constants/defaults';
import { getMonthlySummary, getWeeklyInsights } from '../insights';
import type { Transaction } from '../../types/mom';

const NOW = new Date('2026-12-20T10:00:00.000Z').getTime();
const DAY_MS = 86_400_000;

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx-1',
    assessmentId: 'asmt-1',
    assessmentVersion: ASSESSMENT_VERSION,
    merchant: 'Zomato',
    amount: 300,
    category: 'food',
    date: new Date(NOW - DAY_MS).toISOString(),
    source: 'manual',
    alreadyBought: true,
    need: 'want',
    frequency: 'weekly',
    note: '',
    risk: 55,
    verdict: 'caution',
    message: 'Pause',
    reasons: [],
    ...overrides,
  };
}

describe('monthly summary and weekly insights', () => {
  it('computes savings progress from remaining recorded budget rather than hardcoding 100%', () => {
    const transactions = [makeTx({ amount: 10500, verdict: 'good' })];
    const summary = getMonthlySummary(
      transactions,
      { ...DEFAULT_SETTINGS, budget: 12000, savingsGoal: 3000 },
      NOW
    );

    expect(summary.spentThisMonth).toBe(10500);
    expect(summary.remainingBudget).toBe(1500);
    expect(summary.projectedSavings).toBe(1500);
    expect(summary.savingsProgressPercent).toBe(50);
  });

  it('returns empty insights when no transactions were logged recently', () => {
    expect(getWeeklyInsights([], NOW)).toEqual([]);

    const oldTx = [makeTx({ date: new Date(NOW - 20 * DAY_MS).toISOString() })];
    expect(getWeeklyInsights(oldTx, NOW)).toEqual([]);
  });

  it('generates data-backed weekly category insights when transactions exist', () => {
    const recent = [
      makeTx({ id: '1', category: 'food', amount: 300 }),
      makeTx({ id: '2', category: 'food', amount: 450 }),
    ];
    const insights = getWeeklyInsights(recent, NOW);

    expect(insights.length).toBeGreaterThan(0);
    expect(insights[0]?.text).toContain('2 food delivery purchases');
  });
});
