import { ASSESSMENT_VERSION, DEFAULT_SETTINGS } from './defaults';
import type { MomState, Transaction } from '../types/mom';

const DAY_MS = 86_400_000;

export function createSeedTransactions(now: number = Date.now()): Transaction[] {
  return [
    {
      id: 'sample-1',
      assessmentId: 'seed-assessment-1',
      assessmentVersion: ASSESSMENT_VERSION,
      merchant: 'Zepto',
      amount: 400,
      category: 'snacks',
      date: new Date(now - 1 * DAY_MS).toISOString(),
      source: 'sample',
      alreadyBought: true,
      need: 'want',
      frequency: 'weekly',
      note: 'Late-night chips & soda',
      risk: 76,
      verdict: 'risk',
      message:
        'Beta, ₹400 on snacks at Zepto again? Let us pause for a second before making this a habit.',
      reasons: [
        {
          id: 'cat-discretionary',
          title: 'Discretionary category',
          detail: 'Snacks & treats is usually a want rather than a fixed essential.',
          impact: 18,
          kind: 'warning',
        },
        {
          id: 'intent-want',
          title: 'Marked as a want',
          detail: 'Nothing wrong with a treat, just worth checking against your goal.',
          impact: 16,
          kind: 'warning',
        },
        {
          id: 'repeat-merchant',
          title: 'Repeat spending pattern',
          detail: 'Sample data shows recent quick-commerce snack orders.',
          impact: 14,
          kind: 'warning',
        },
      ],
    },
    {
      id: 'sample-2',
      assessmentId: 'seed-assessment-2',
      assessmentVersion: ASSESSMENT_VERSION,
      merchant: 'Metro Card',
      amount: 250,
      category: 'transport',
      date: new Date(now - 2 * DAY_MS).toISOString(),
      source: 'sample',
      alreadyBought: true,
      need: 'need',
      frequency: 'weekly',
      note: 'Office commute pass',
      risk: 8,
      verdict: 'good',
      message: 'Looks sensible, beta. Essential commute expense that fits your plan.',
      reasons: [
        {
          id: 'cat-essential',
          title: 'Essential category',
          detail: 'Transport is generally a practical, necessary expense.',
          impact: -18,
          kind: 'positive',
        },
        {
          id: 'intent-need',
          title: 'Marked as a need',
          detail: 'Mom respected your judgment on a necessary expense.',
          impact: -12,
          kind: 'positive',
        },
      ],
    },
    {
      id: 'sample-3',
      assessmentId: 'seed-assessment-3',
      assessmentVersion: ASSESSMENT_VERSION,
      merchant: 'Zomato',
      amount: 320,
      category: 'food',
      date: new Date(now - 3 * DAY_MS).toISOString(),
      source: 'sample',
      alreadyBought: true,
      need: 'unsure',
      frequency: 'weekly',
      note: 'Ordered dinner on a busy weekday',
      risk: 49,
      verdict: 'caution',
      message:
        'Ordering in again, beta? Check if there is something quick at home before tapping pay.',
      reasons: [
        {
          id: 'cat-discretionary',
          title: 'Discretionary category',
          detail: 'Food delivery can add up quickly across a busy week.',
          impact: 18,
          kind: 'warning',
        },
        {
          id: 'freq-weekly',
          title: 'Regular habit',
          detail: 'Marked as a purchase you make a few times a week.',
          impact: 6,
          kind: 'warning',
        },
      ],
    },
    {
      id: 'sample-4',
      assessmentId: 'seed-assessment-4',
      assessmentVersion: ASSESSMENT_VERSION,
      merchant: 'DMart',
      amount: 1350,
      category: 'groceries',
      date: new Date(now - 5 * DAY_MS).toISOString(),
      source: 'sample',
      alreadyBought: true,
      need: 'need',
      frequency: 'weekly',
      note: 'Weekly groceries and kitchen staples',
      risk: 14,
      verdict: 'good',
      message: 'Home essentials for the week — practical and well within your budget.',
      reasons: [
        {
          id: 'cat-essential',
          title: 'Essential category',
          detail: 'Groceries are foundational household spending.',
          impact: -18,
          kind: 'positive',
        },
        {
          id: 'budget-share',
          title: 'Moderate budget share',
          detail: 'About 11% of your recorded monthly budget, well within remaining room.',
          impact: 9,
          kind: 'neutral',
        },
      ],
    },
    {
      id: 'sample-5',
      assessmentId: 'seed-assessment-5',
      assessmentVersion: ASSESSMENT_VERSION,
      merchant: 'Apollo Pharmacy',
      amount: 540,
      category: 'health',
      date: new Date(now - 8 * DAY_MS).toISOString(),
      source: 'sample',
      alreadyBought: true,
      need: 'need',
      frequency: 'first',
      note: 'Monthly prescriptions',
      risk: 5,
      verdict: 'good',
      message: 'Health comes first, beta. Never hesitate on medicine you need.',
      reasons: [
        {
          id: 'cat-essential',
          title: 'Essential category',
          detail: 'Health & medicine is protected spending — Mom does not discourage it.',
          impact: -18,
          kind: 'positive',
        },
      ],
    },
  ];
}

export function createSampleState(now: number = Date.now()): MomState {
  return {
    schemaVersion: 2,
    settings: { ...DEFAULT_SETTINGS },
    consent: {
      momEnabled: null,
      updatedAt: null,
    },
    transactions: createSeedTransactions(now),
    lastAnalysis: null,
  };
}

export function createEmptyState(momEnabled: boolean | null = null): MomState {
  return {
    schemaVersion: 2,
    settings: { ...DEFAULT_SETTINGS },
    consent: {
      momEnabled,
      updatedAt: momEnabled === null ? null : new Date().toISOString(),
    },
    transactions: [],
    lastAnalysis: null,
  };
}
