import { useEffect, useState, type FormEvent } from 'react';
import { LIMITS } from '../constants/defaults';
import { cautionLabel, toneDescription } from '../lib/format';
import { getTonePreviewMessage } from '../lib/personality';
import { validateSettingsDraft, type SettingsFieldErrors } from '../lib/validation';
import { ConfirmDialog } from './ConfirmDialog';
import { ShieldIcon } from './Icons';
import type { CautionLevel, ConsentState, MomSettings, Tone } from '../types/mom';

interface SettingsViewProps {
  settings: MomSettings;
  consent: ConsentState;
  onSaveSettings: (next: MomSettings) => void;
  onToggleConsent: (enabled: boolean) => void;
  onResetToSample: () => void;
  onClearAll: () => void;
}

export function SettingsView({
  settings,
  consent,
  onSaveSettings,
  onToggleConsent,
  onResetToSample,
  onClearAll,
}: SettingsViewProps) {
  const [tone, setTone] = useState<Tone>(settings.tone);
  const [caution, setCaution] = useState<CautionLevel>(settings.caution);
  const [budget, setBudget] = useState<string>(String(settings.budget));
  const [savingsGoal, setSavingsGoal] = useState<string>(String(settings.savingsGoal));
  const [goalName, setGoalName] = useState<string>(settings.goalName);
  const [errors, setErrors] = useState<SettingsFieldErrors>({});
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);

  useEffect(() => {
    setTone(settings.tone);
    setCaution(settings.caution);
    setBudget(String(settings.budget));
    setSavingsGoal(String(settings.savingsGoal));
    setGoalName(settings.goalName);
  }, [settings]);

  const momActive = consent.momEnabled === true;

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateSettingsDraft({ budget, savingsGoal, goalName });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    onSaveSettings({
      tone,
      caution,
      budget: Number(budget),
      savingsGoal: Number(savingsGoal),
      goalName: goalName.trim() || 'Savings goal',
    });
  }

  return (
    <div className="settings-grid">
      <form className="card" onSubmit={handleSave} noValidate>
        <div className="card-header">
          <div>
            <h2>Mom AI personality &amp; caution</h2>
            <p>Tone changes wording only; caution changes risk thresholds and weights.</p>
          </div>
        </div>

        <div className="setting-row">
          <div className="field">
            <label htmlFor="settings-tone">Mom&apos;s tone (wording only)</label>
            <select
              id="settings-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value as Tone)}
            >
              <option value="gentle">Gentle · Warm &amp; supportive</option>
              <option value="balanced">Balanced · Caring &amp; direct</option>
              <option value="strict">Strict · Firm &amp; concise</option>
            </select>
            <span className="field-hint">
              {toneDescription(tone)}. Switching tone never alters your numeric score or verdict.
            </span>
          </div>
          <div className="tone-preview">
            <strong>Sample line ({tone}):</strong> “{getTonePreviewMessage(tone, goalName)}”
          </div>
        </div>

        <div className="setting-row">
          <div className="field">
            <label htmlFor="settings-caution">
              Caution level (scoring sensitivity): <strong>{cautionLabel(caution)} ({caution}/5)</strong>
            </label>
            <input
              id="settings-caution"
              type="range"
              min={1}
              max={5}
              step={1}
              value={caution}
              onChange={(e) => setCaution(Number(e.target.value) as CautionLevel)}
            />
            <div className="range-labels">
              <span>Very relaxed</span>
              <span>Very cautious</span>
            </div>
            <span className="field-hint">
              Higher caution lowers verdict thresholds and increases baseline sensitivity to
              discretionary spending.
            </span>
          </div>
        </div>

        <div className="setting-row">
          <div className="field">
            <label htmlFor="settings-budget">Monthly spending budget (₹)</label>
            <input
              id="settings-budget"
              type="number"
              min={LIMITS.budgetMin}
              max={LIMITS.budgetMax}
              step="100"
              value={budget}
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={errors.budget ? 'settings-budget-err' : undefined}
              onChange={(e) => {
                setBudget(e.target.value);
                setErrors((prev) => ({ ...prev, budget: undefined }));
              }}
            />
            {errors.budget && (
              <span id="settings-budget-err" className="field-error" role="alert">
                {errors.budget}
              </span>
            )}
          </div>
        </div>

        <div className="setting-row">
          <div className="field">
            <label htmlFor="settings-savings">Monthly savings target (₹)</label>
            <input
              id="settings-savings"
              type="number"
              min={LIMITS.savingsMin}
              max={LIMITS.savingsMax}
              step="100"
              value={savingsGoal}
              aria-invalid={Boolean(errors.savingsGoal)}
              aria-describedby={errors.savingsGoal ? 'settings-savings-err' : undefined}
              onChange={(e) => {
                setSavingsGoal(e.target.value);
                setErrors((prev) => ({ ...prev, savingsGoal: undefined }));
              }}
            />
            {errors.savingsGoal && (
              <span id="settings-savings-err" className="field-error" role="alert">
                {errors.savingsGoal}
              </span>
            )}
          </div>
        </div>

        <div className="setting-row">
          <div className="field">
            <label htmlFor="settings-goal-name">Savings goal name</label>
            <input
              id="settings-goal-name"
              type="text"
              maxLength={LIMITS.goalNameMaxLength}
              placeholder="e.g. New laptop fund"
              value={goalName}
              aria-invalid={Boolean(errors.goalName)}
              aria-describedby={errors.goalName ? 'settings-goal-err' : undefined}
              onChange={(e) => {
                setGoalName(e.target.value);
                setErrors((prev) => ({ ...prev, goalName: undefined }));
              }}
            />
            {errors.goalName && (
              <span id="settings-goal-err" className="field-error" role="alert">
                {errors.goalName}
              </span>
            )}
          </div>
        </div>

        <div className="setting-row">
          <button type="submit" className="btn btn-primary">
            Save preferences
          </button>
        </div>
      </form>

      <div className="stack">
        <article className="card">
          <div className="card-header">
            <div>
              <h2>Consent &amp; control</h2>
              <p>Mom AI is strictly opt-in and advisory.</p>
            </div>
            <ShieldIcon size={20} />
          </div>

          <div className="toggle-row">
            <div>
              <strong style={{ fontSize: '14px', display: 'block' }}>Enable Mom AI checks</strong>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                {momActive
                  ? 'Active — purchase checks run locally in your browser.'
                  : consent.momEnabled === false
                    ? 'Paused — no advice checks until you re-enable.'
                    : 'Not decided yet — toggle on when ready.'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={momActive}
              aria-label="Enable Mom AI checks"
              className="switch-btn"
              onClick={() => onToggleConsent(!momActive)}
            />
          </div>

          <div className="advisory-note" style={{ marginTop: '14px' }}>
            <span>
              <strong>Mom AI does not control payments.</strong> It cannot initiate, block, delay,
              cancel, or reverse UPI/card/bank transactions.
            </span>
          </div>
        </article>

        <article className="card">
          <div className="card-header">
            <div>
              <h2>Data source &amp; privacy</h2>
              <p>How this prototype handles your data.</p>
            </div>
          </div>

          <ul className="consent-points" style={{ marginTop: 0 }}>
            <li>
              <strong>Current data sources:</strong> Pre-loaded <em>Sample data</em> and entries you
              manually add. No live Google Pay, UPI, SMS, or bank connection exists.
            </li>
            <li>
              <strong>Storage location:</strong> Saved only in this browser&apos;s{' '}
              <code>localStorage</code>. Nothing is sent to an external API or LLM.
            </li>
            <li>
              <strong>Never collected:</strong> UPI PINs, OTPs, CVVs, card numbers, passwords, or
              authentication tokens.
            </li>
          </ul>

          <div className="privacy-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setConfirmAction('reset')}
            >
              Reset to sample data
            </button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() => setConfirmAction('clear')}
            >
              Clear all Mom AI data
            </button>
          </div>
        </article>
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'clear'
            ? 'Clear all recorded Mom AI data?'
            : 'Reset back to sample data?'
        }
        description={
          confirmAction === 'clear'
            ? 'This deletes all saved transactions (both sample and manually added) and resets budget/personality settings to defaults. This cannot be undone.'
            : 'This replaces your current recorded history and settings with the original sample demo dataset.'
        }
        confirmLabel={confirmAction === 'clear' ? 'Clear all data' : 'Reset data'}
        destructive={confirmAction === 'clear'}
        onConfirm={() => {
          if (confirmAction === 'clear') onClearAll();
          if (confirmAction === 'reset') onResetToSample();
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
