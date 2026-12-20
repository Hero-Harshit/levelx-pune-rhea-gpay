import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORY_LIST } from '../constants/categories';
import { LIMITS } from '../constants/defaults';
import { formatINR } from '../lib/format';
import { evaluatePurchase } from '../lib/scoring';
import {
  validatePurchaseDraft,
  type PurchaseFieldErrors,
  type PurchaseFormDraft,
} from '../lib/validation';
import { VerdictBadge } from './Badges';
import { AlertIcon, SparkIcon } from './Icons';
import type {
  AssessmentResult,
  CategoryId,
  FrequencyType,
  MomSettings,
  NeedType,
  PurchaseCheckInput,
  Transaction,
} from '../types/mom';

interface PurchaseCheckViewProps {
  settings: MomSettings;
  momEnabled: boolean | null;
  transactions: Transaction[];
  prefillInput: PurchaseCheckInput | null;
  onClearPrefill: () => void;
  onEnableMom: () => void;
  onAnalyzed: (result: AssessmentResult) => void;
  onSaveTransaction: (result: AssessmentResult) => { status: 'saved' | 'duplicate' };
  onRethink: () => void;
}

const BLANK_DRAFT: PurchaseFormDraft = {
  merchant: '',
  amount: '',
  category: 'snacks',
  need: 'unsure',
  frequency: 'first',
  reason: '',
  alreadyBought: false,
};

export function PurchaseCheckView({
  settings,
  momEnabled,
  transactions,
  prefillInput,
  onClearPrefill,
  onEnableMom,
  onAnalyzed,
  onSaveTransaction,
  onRethink,
}: PurchaseCheckViewProps) {
  const [draft, setDraft] = useState<PurchaseFormDraft>(BLANK_DRAFT);
  const [errors, setErrors] = useState<PurchaseFieldErrors>({});
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [savedAssessmentId, setSavedAssessmentId] = useState<string | null>(null);

  useEffect(() => {
    if (!prefillInput) return;
    setDraft({
      merchant: prefillInput.merchant,
      amount: String(prefillInput.amount),
      category: prefillInput.category,
      need: prefillInput.need,
      frequency: prefillInput.frequency,
      reason: prefillInput.reason,
      alreadyBought: prefillInput.alreadyBought,
    });
    setErrors({});
    setResult(null);
    setSavedAssessmentId(null);
    onClearPrefill();
  }, [prefillInput, onClearPrefill]);

  const isAlreadySaved =
    result !== null &&
    (savedAssessmentId === result.assessmentId ||
      transactions.some((tx) => tx.assessmentId === result.assessmentId));

  function updateField<K extends keyof PurchaseFormDraft>(key: K, value: PurchaseFormDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (key === 'merchant' || key === 'amount' || key === 'reason') {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validatePurchaseDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    const evaluation = evaluatePurchase(
      {
        merchant: draft.merchant.trim(),
        amount: Number(draft.amount),
        category: draft.category,
        need: draft.need,
        frequency: draft.frequency,
        reason: draft.reason.trim(),
        alreadyBought: draft.alreadyBought,
      },
      { settings, transactions }
    );
    setResult(evaluation);
    setSavedAssessmentId(null);
    onAnalyzed(evaluation);
  }

  function handleSave() {
    if (!result || isAlreadySaved) return;
    const outcome = onSaveTransaction(result);
    if (outcome.status === 'saved' || outcome.status === 'duplicate') {
      setSavedAssessmentId(result.assessmentId);
    }
  }

  function handleRethink() {
    setResult(null);
    setSavedAssessmentId(null);
    onRethink();
  }

  return (
    <div className="check-layout">
      <article className="card">
        <div className="card-header">
          <div>
            <h2>What are you thinking of buying?</h2>
            <p>Short check — Mom only asks what is needed to give honest context.</p>
          </div>
          <SparkIcon size={20} />
        </div>

        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="field full">
            <label htmlFor="check-merchant">Store or merchant</label>
            <input
              id="check-merchant"
              type="text"
              maxLength={LIMITS.merchantMaxLength}
              placeholder="e.g. Zepto, Zomato, DMart"
              value={draft.merchant}
              aria-invalid={Boolean(errors.merchant)}
              aria-describedby={errors.merchant ? 'check-merchant-err' : undefined}
              onChange={(e) => updateField('merchant', e.target.value)}
            />
            {errors.merchant && (
              <span id="check-merchant-err" className="field-error" role="alert">
                {errors.merchant}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="check-amount">Amount (₹)</label>
            <input
              id="check-amount"
              type="number"
              min={LIMITS.amountMin}
              max={LIMITS.amountMax}
              step="1"
              inputMode="decimal"
              placeholder="400"
              value={draft.amount}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'check-amount-err' : undefined}
              onChange={(e) => updateField('amount', e.target.value)}
            />
            {errors.amount && (
              <span id="check-amount-err" className="field-error" role="alert">
                {errors.amount}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="check-category">Category</label>
            <select
              id="check-category"
              value={draft.category}
              onChange={(e) => updateField('category', e.target.value as CategoryId)}
            >
              {CATEGORY_LIST.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="check-need">Need or want?</label>
            <select
              id="check-need"
              value={draft.need}
              onChange={(e) => updateField('need', e.target.value as NeedType)}
            >
              <option value="unsure">Not sure yet</option>
              <option value="need">I genuinely need it</option>
              <option value="want">I just want it</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="check-frequency">How often?</label>
            <select
              id="check-frequency"
              value={draft.frequency}
              onChange={(e) => updateField('frequency', e.target.value as FrequencyType)}
            >
              <option value="first">First time / rarely</option>
              <option value="weekly">A few times a week</option>
              <option value="daily">Almost every day</option>
            </select>
          </div>

          <div className="field full">
            <label htmlFor="check-reason">Reason or context (optional)</label>
            <textarea
              id="check-reason"
              rows={2}
              maxLength={LIMITS.reasonMaxLength}
              placeholder="e.g. Friends are coming over tonight, skipped lunch, urgent medicine..."
              value={draft.reason}
              aria-invalid={Boolean(errors.reason)}
              aria-describedby={errors.reason ? 'check-reason-err' : 'check-reason-hint'}
              onChange={(e) => updateField('reason', e.target.value)}
            />
            {errors.reason ? (
              <span id="check-reason-err" className="field-error" role="alert">
                {errors.reason}
              </span>
            ) : (
              <span id="check-reason-hint" className="field-hint">
                Mom gives extra weight to your own context. Never paste OTPs, UPI PINs, or card details.
              </span>
            )}
          </div>

          <div className="field full">
            <div className="checkbox-row">
              <input
                id="check-already-bought"
                type="checkbox"
                checked={draft.alreadyBought}
                onChange={(e) => updateField('alreadyBought', e.target.checked)}
              />
              <div>
                <label htmlFor="check-already-bought">I&apos;ve already made this purchase</label>
                <div className="field-hint">
                  Switches this flow into a calm post-transaction reflection.
                </div>
              </div>
            </div>
          </div>

          <div className="field full" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={momEnabled === false}>
              {draft.alreadyBought ? 'Reflect with Mom AI' : 'Ask Mom AI'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setDraft(BLANK_DRAFT);
                setErrors({});
                setResult(null);
                setSavedAssessmentId(null);
              }}
            >
              Clear form
            </button>
          </div>

          {momEnabled === false && (
            <div className="field full">
              <div className="advisory-note">
                <AlertIcon size={16} />
                <div>
                  Mom AI is paused right now.{' '}
                  <button type="button" className="btn-link" onClick={onEnableMom}>
                    Enable Mom AI
                  </button>{' '}
                  to run purchase checks.
                </div>
              </div>
            </div>
          )}
        </form>
      </article>

      <article className="card" aria-live="polite">
        <div className="card-header">
          <div>
            <h2>Mom&apos;s verdict</h2>
            <p>Transparent local rule-based score (not financial advice).</p>
          </div>
        </div>

        {!result ? (
          <div className="verdict-placeholder">
            <SparkIcon size={30} />
            <strong style={{ color: 'var(--ink)' }}>Ready when you are</strong>
            <p style={{ margin: 0, fontSize: '13px', maxWidth: '30ch' }}>
              Fill in the short form and Mom will explain the exact signals behind her suggestion.
            </p>
          </div>
        ) : (
          <div className="verdict-result">
            <div className="advisory-note">
              <AlertIcon size={16} />
              <span>
                <strong>Advisory check only</strong> — this is not a payment failure, bank decline,
                or fraud alert. You decide whether to pay.
              </span>
            </div>

            <div className="verdict-top">
              <VerdictBadge verdict={result.verdict} />
              <span className="verdict-score">Pause-risk score: {result.score}/100</span>
            </div>

            <p className="verdict-message">“{result.message}”</p>
            <p className="verdict-detail">{result.detail}</p>

            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px' }}>
                Why Mom gave this score ({result.merchant} · {formatINR(result.amount)})
              </div>
              <div className="reasons-list">
                {result.reasons.map((reason) => (
                  <div key={reason.id} className="reason-row">
                    <div>
                      <strong>{reason.title}</strong>
                      <span>{reason.detail}</span>
                    </div>
                    <div className={`reason-impact ${reason.kind}`}>
                      {reason.impact > 0 ? `+${reason.impact}` : reason.impact}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="verdict-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={isAlreadySaved}
              >
                {isAlreadySaved
                  ? 'Saved to history'
                  : result.input.alreadyBought
                    ? 'Save reflection'
                    : 'Save as bought'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleRethink}>
                I&apos;ll rethink it
              </button>
            </div>

            <p className="disclaimer">
              Engine: local deterministic rules v{result.assessmentVersion}. Score is for personal
              reflection only and is not a psychological or financial diagnosis.
            </p>
          </div>
        )}
      </article>
    </div>
  );
}
