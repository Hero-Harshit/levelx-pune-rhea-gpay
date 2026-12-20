import { describe, expect, it } from 'vitest';
import { ASSESSMENT_VERSION, DEFAULT_SETTINGS } from '../../constants/defaults';
import { evaluatePurchase } from '../scoring';
import type { MomSettings, PurchaseCheckInput, Transaction } from '../../types/mom';

const NOW = new Date('2026-12-20T10:00:00.000Z').getTime();
const DAY_MS = 86_400_000;

function makeTx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: `tx-${Math.random()}`,
    assessmentId: `asmt-${Math.random()}`,
    assessmentVersion: ASSESSMENT_VERSION,
    merchant: 'Zepto',
    amount: 400,
    category: 'snacks',
    date: new Date(NOW - DAY_MS).toISOString(),
    source: 'manual',
    alreadyBought: true,
    need: 'want',
    frequency: 'weekly',
    note: '',
    risk: 70,
    verdict: 'risk',
    message: 'Pause',
    reasons: [],
    ...overrides,
  };
}

function makeInput(overrides: Partial<PurchaseCheckInput> = {}): PurchaseCheckInput {
  return {
    merchant: 'Zepto',
    amount: 400,
    category: 'snacks',
    need: 'unsure',
    frequency: 'first',
    reason: '',
    alreadyBought: false,
    ...overrides,
  };
}

describe('evaluatePurchase scoring engine', () => {
  it('scores an essential purchase as low risk (Looks okay)', () => {
    const result = evaluatePurchase(
      makeInput({
        merchant: 'Apollo Pharmacy',
        amount: 600,
        category: 'health',
        need: 'need',
        frequency: 'first',
      }),
      { settings: DEFAULT_SETTINGS, transactions: [], now: NOW }
    );

    expect(result.verdict).toBe('good');
    expect(result.score).toBeLessThan(30);
    expect(result.assessmentVersion).toBe(ASSESSMENT_VERSION);
    expect(result.assessmentId).toBeTruthy();
    expect(result.reasons.some((r) => r.id === 'cat-essential')).toBe(true);
  });

  it('does not auto-flag a large essential needed purchase that fits the budget', () => {
    const result = evaluatePurchase(
      makeInput({
        merchant: 'City Hospital',
        amount: 3000,
        category: 'health',
        need: 'need',
        frequency: 'first',
      }),
      { settings: DEFAULT_SETTINGS, transactions: [], now: NOW }
    );

    expect(result.verdict).toBe('good');
    expect(result.score).toBeLessThan(40);
  });

  it('scores a discretionary want higher than an essential need', () => {
    const essential = evaluatePurchase(
      makeInput({ merchant: 'DMart', amount: 500, category: 'groceries', need: 'need' }),
      { settings: DEFAULT_SETTINGS, transactions: [], now: NOW }
    );
    const discretionary = evaluatePurchase(
      makeInput({ merchant: 'Zepto', amount: 500, category: 'snacks', need: 'want' }),
      { settings: DEFAULT_SETTINGS, transactions: [], now: NOW }
    );

    expect(discretionary.score).toBeGreaterThan(essential.score);
  });

  it('increases risk for repeated category spending and repeated merchant orders', () => {
    const clean = evaluatePurchase(makeInput({ merchant: 'Zepto', amount: 400, category: 'snacks' }), {
      settings: DEFAULT_SETTINGS,
      transactions: [],
      now: NOW,
    });

    const history: Transaction[] = [
      makeTx({ id: '1', merchant: 'Zepto', category: 'snacks', date: new Date(NOW - DAY_MS).toISOString() }),
      makeTx({ id: '2', merchant: 'Blinkit', category: 'snacks', date: new Date(NOW - 2 * DAY_MS).toISOString() }),
      makeTx({ id: '3', merchant: 'Swiggy Instamart', category: 'snacks', date: new Date(NOW - 3 * DAY_MS).toISOString() }),
    ];

    const repeated = evaluatePurchase(makeInput({ merchant: 'Zepto', amount: 400, category: 'snacks' }), {
      settings: DEFAULT_SETTINGS,
      transactions: history,
      now: NOW,
    });

    expect(repeated.score).toBeGreaterThan(clean.score);
    expect(repeated.reasons.some((r) => r.id === 'repeat-category-high')).toBe(true);
    expect(repeated.reasons.some((r) => r.id === 'repeat-merchant')).toBe(true);
    expect(repeated.verdict).toBe('risk');
  });

  it('increases risk sharply when purchase exceeds remaining budget', () => {
    const nearLimitHistory = [
      makeTx({ id: 'big', merchant: 'Rent', category: 'bills', amount: 11800, date: new Date(NOW - DAY_MS).toISOString() }),
    ];

    const result = evaluatePurchase(
      makeInput({ merchant: 'Myntra', amount: 900, category: 'shopping', need: 'want' }),
      { settings: DEFAULT_SETTINGS, transactions: nearLimitHistory, now: NOW }
    );

    expect(result.reasons.some((r) => r.id === 'over-remaining')).toBe(true);
    expect(result.reasons.some((r) => r.id === 'month-near-limit')).toBe(true);
    expect(result.verdict).toBe('risk');
  });

  it('respects need vs want vs unsure', () => {
    const need = evaluatePurchase(makeInput({ need: 'need' }), {
      settings: DEFAULT_SETTINGS,
      transactions: [],
      now: NOW,
    });
    const unsure = evaluatePurchase(makeInput({ need: 'unsure' }), {
      settings: DEFAULT_SETTINGS,
      transactions: [],
      now: NOW,
    });
    const want = evaluatePurchase(makeInput({ need: 'want' }), {
      settings: DEFAULT_SETTINGS,
      transactions: [],
      now: NOW,
    });

    expect(need.score).toBeLessThan(unsure.score);
    expect(unsure.score).toBeLessThan(want.score);
  });

  it('gives real weight to user-supplied context such as hosting friends or emergencies', () => {
    const base = evaluatePurchase(makeInput({ reason: '' }), {
      settings: DEFAULT_SETTINGS,
      transactions: [],
      now: NOW,
    });
    const hosting = evaluatePurchase(
      makeInput({ reason: 'Friends are coming over tonight' }),
      { settings: DEFAULT_SETTINGS, transactions: [], now: NOW }
    );
    const impulseCue = evaluatePurchase(
      makeInput({ reason: 'Just bored and scrolling late night' }),
      { settings: DEFAULT_SETTINGS, transactions: [], now: NOW }
    );

    expect(hosting.score).toBeLessThan(base.score);
    expect(hosting.signals.contextMatches).toContain('Hosting or planned occasion');
    expect(impulseCue.score).toBeGreaterThan(base.score);
    expect(impulseCue.signals.contextMatches).toContain('Impulse trigger mentioned');
  });

  it('raises score and lowers thresholds when caution increases from relaxed to very cautious', () => {
    const relaxedSettings: MomSettings = { ...DEFAULT_SETTINGS, caution: 1 };
    const strictSettings: MomSettings = { ...DEFAULT_SETTINGS, caution: 5 };
    const input = makeInput({ merchant: 'Zomato', amount: 450, category: 'food', need: 'want', frequency: 'weekly' });

    const relaxed = evaluatePurchase(input, { settings: relaxedSettings, transactions: [], now: NOW });
    const cautious = evaluatePurchase(input, { settings: strictSettings, transactions: [], now: NOW });

    expect(cautious.score).toBeGreaterThan(relaxed.score);
    expect(cautious.signals.threshold).toBeLessThan(relaxed.signals.threshold);
  });

  it('keeps score and verdict identical across tones while changing wording', () => {
    const input = makeInput({ merchant: 'Zomato', amount: 450, category: 'food', need: 'want' });
    const gentle = evaluatePurchase(input, {
      settings: { ...DEFAULT_SETTINGS, tone: 'gentle' },
      transactions: [],
      now: NOW,
    });
    const balanced = evaluatePurchase(input, {
      settings: { ...DEFAULT_SETTINGS, tone: 'balanced' },
      transactions: [],
      now: NOW,
    });
    const strict = evaluatePurchase(input, {
      settings: { ...DEFAULT_SETTINGS, tone: 'strict' },
      transactions: [],
      now: NOW,
    });

    expect(gentle.score).toBe(balanced.score);
    expect(balanced.score).toBe(strict.score);
    expect(gentle.verdict).toBe(balanced.verdict);
    expect(balanced.verdict).toBe(strict.verdict);
    expect(new Set([gentle.message, balanced.message, strict.message]).size).toBe(3);
  });
});
