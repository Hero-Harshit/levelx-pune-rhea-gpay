import { LIMITS } from '../constants/defaults';
import type { CategoryId, FrequencyType, NeedType } from '../types/mom';

export interface PurchaseFormDraft {
  merchant: string;
  amount: string;
  category: CategoryId;
  need: NeedType;
  frequency: FrequencyType;
  reason: string;
  alreadyBought: boolean;
}

export type PurchaseFieldErrors = Partial<Record<'merchant' | 'amount' | 'reason', string>>;

export interface SettingsFormDraft {
  budget: string;
  savingsGoal: string;
  goalName: string;
}

export type SettingsFieldErrors = Partial<Record<'budget' | 'savingsGoal' | 'goalName', string>>;

const CREDENTIAL_PATTERNS: Array<{ regex: RegExp; message: string }> = [
  {
    regex: /\b(upi\s*pin|cvv|cvc|otp|one[- ]time[- ]password|password|passcode|mpin)\b/i,
    message: 'Please never enter UPI PINs, OTPs, CVVs, or passwords here.',
  },
  {
    regex: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{1,7}\b/,
    message: 'That looks like a card or account number. Please remove it before continuing.',
  },
  {
    regex: /\bpin\s*[:=-]?\s*\d{4,6}\b/i,
    message: 'That looks like a PIN code. Mom AI never asks for payment credentials.',
  },
];

export function detectSensitiveText(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  for (const rule of CREDENTIAL_PATTERNS) {
    if (rule.regex.test(trimmed)) {
      return rule.message;
    }
  }
  return null;
}

export function validatePurchaseDraft(draft: PurchaseFormDraft): PurchaseFieldErrors {
  const errors: PurchaseFieldErrors = {};
  const merchant = draft.merchant.trim();
  const reason = draft.reason.trim();
  const amount = Number(draft.amount);

  if (!merchant) {
    errors.merchant = 'Enter the store or merchant name.';
  } else if (merchant.length > LIMITS.merchantMaxLength) {
    errors.merchant = `Keep the merchant name under ${LIMITS.merchantMaxLength} characters.`;
  } else {
    const sensitive = detectSensitiveText(merchant);
    if (sensitive) errors.merchant = sensitive;
  }

  if (draft.amount.trim() === '' || !Number.isFinite(amount)) {
    errors.amount = 'Enter a valid amount in INR.';
  } else if (amount < LIMITS.amountMin) {
    errors.amount = `Amount must be at least ₹${LIMITS.amountMin}.`;
  } else if (amount > LIMITS.amountMax) {
    errors.amount = `Amount must be ₹${LIMITS.amountMax.toLocaleString('en-IN')} or less.`;
  }

  if (reason.length > LIMITS.reasonMaxLength) {
    errors.reason = `Keep the note under ${LIMITS.reasonMaxLength} characters.`;
  } else {
    const sensitive = detectSensitiveText(reason);
    if (sensitive) errors.reason = sensitive;
  }

  return errors;
}

export function validateSettingsDraft(draft: SettingsFormDraft): SettingsFieldErrors {
  const errors: SettingsFieldErrors = {};
  const budget = Number(draft.budget);
  const savings = Number(draft.savingsGoal);
  const goalName = draft.goalName.trim();

  if (draft.budget.trim() === '' || !Number.isFinite(budget)) {
    errors.budget = 'Enter a valid monthly budget in INR.';
  } else if (budget < LIMITS.budgetMin || budget > LIMITS.budgetMax) {
    errors.budget = `Budget must be between ₹${LIMITS.budgetMin} and ₹${LIMITS.budgetMax.toLocaleString('en-IN')}.`;
  }

  if (draft.savingsGoal.trim() === '' || !Number.isFinite(savings)) {
    errors.savingsGoal = 'Enter a valid savings target (0 or more).';
  } else if (savings < LIMITS.savingsMin || savings > LIMITS.savingsMax) {
    errors.savingsGoal = `Savings target must be between ₹0 and ₹${LIMITS.savingsMax.toLocaleString('en-IN')}.`;
  }

  if (goalName.length > LIMITS.goalNameMaxLength) {
    errors.goalName = `Goal name must be under ${LIMITS.goalNameMaxLength} characters.`;
  } else {
    const sensitive = detectSensitiveText(goalName);
    if (sensitive) errors.goalName = sensitive;
  }

  return errors;
}
