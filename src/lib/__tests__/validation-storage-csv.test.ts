import { describe, expect, it } from 'vitest';
import { ASSESSMENT_VERSION, STORAGE_KEY } from '../../constants/defaults';
import { buildTransactionsCsv, sanitizeCsvCell } from '../csv';
import { loadState, saveState } from '../storage';
import { detectSensitiveText, validatePurchaseDraft, validateSettingsDraft } from '../validation';
import type { Transaction } from '../../types/mom';

describe('validation and credential guards', () => {
  it('rejects blank merchant and invalid amounts', () => {
    const errors = validatePurchaseDraft({
      merchant: '   ',
      amount: '-50',
      category: 'snacks',
      need: 'want',
      frequency: 'first',
      reason: '',
      alreadyBought: false,
    });

    expect(errors.merchant).toBeTruthy();
    expect(errors.amount).toBeTruthy();
  });

  it('blocks credential-like inputs such as OTP, UPI PIN, and card numbers', () => {
    expect(detectSensitiveText('My OTP is 482910')).toBeTruthy();
    expect(detectSensitiveText('upi pin 1234')).toBeTruthy();
    expect(detectSensitiveText('4111 1111 1111 1234')).toBeTruthy();
    expect(detectSensitiveText('Friends are coming over')).toBeNull();
  });

  it('validates budget and savings settings', () => {
    const errors = validateSettingsDraft({
      budget: '0',
      savingsGoal: '-100',
      goalName: 'Laptop',
    });
    expect(errors.budget).toBeTruthy();
    expect(errors.savingsGoal).toBeTruthy();
    expect(errors.goalName).toBeUndefined();
  });
});

describe('storage recovery and persistence', () => {
  it('recovers gracefully from corrupted JSON in localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const loaded = loadState();

    expect(loaded.warning).toBeTruthy();
    expect(loaded.state.transactions.length).toBeGreaterThan(0);
    expect(loaded.state.transactions[0]?.source).toBe('sample');
  });

  it('saves and reloads state cleanly', () => {
    const initial = loadState().state;
    const saved = saveState({
      ...initial,
      settings: { ...initial.settings, budget: 18500, tone: 'gentle' },
    });
    expect(saved.ok).toBe(true);

    const reloaded = loadState();
    expect(reloaded.warning).toBeNull();
    expect(reloaded.state.settings.budget).toBe(18500);
    expect(reloaded.state.settings.tone).toBe('gentle');
  });
});

describe('CSV export sanitization', () => {
  it('neutralizes spreadsheet formula injection characters', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(sanitizeCsvCell('+cmd|calc')).toBe(`"'+cmd|calc"`);
    expect(sanitizeCsvCell('-100')).toBe(`"'-100"`);
    expect(sanitizeCsvCell('@evil')).toBe(`"'@evil"`);
    expect(sanitizeCsvCell('Zepto "Express"')).toBe(`"Zepto ""Express"""`);
  });

  it('includes audit columns and provenance in generated CSV', () => {
    const sampleTx: Transaction[] = [
      {
        id: 'tx-1',
        assessmentId: 'asmt-1',
        assessmentVersion: ASSESSMENT_VERSION,
        merchant: '=Zepto',
        amount: 400,
        category: 'snacks',
        date: '2026-12-20T05:00:00.000Z',
        source: 'manual',
        alreadyBought: false,
        need: 'want',
        frequency: 'weekly',
        note: 'Movie night',
        risk: 72,
        verdict: 'risk',
        message: 'Pause',
        reasons: [],
      },
    ];

    const csv = buildTransactionsCsv(sampleTx);
    expect(csv).toContain('Data Source');
    expect(csv).toContain('Assessment Version');
    expect(csv).toContain(`"'=Zepto"`);
    expect(csv).toContain('"Manually added"');
  });
});
