import { useCallback, useState } from 'react';
import { DemoPayView } from './components/DemoPayView';
import { HistoryView } from './components/HistoryView';
import { PurchaseCheckView } from './components/PurchaseCheckView';
import { SettingsView } from './components/SettingsView';
import { Toast } from './components/Toast';
import { useMomState } from './hooks/useMomState';
import { formatINR } from './lib/format';
import type { AppView, PurchaseCheckInput } from './types/mom';

type PureAppView = Exclude<AppView, 'overview'>;

const SUBVIEW_TITLES: Record<Exclude<PureAppView, 'demo-pay'>, string> = {
  check: 'Check before I pay',
  history: 'History & insights',
  settings: 'Mom AI settings',
};

export function App() {
  const [activeView, setActiveView] = useState<PureAppView>('demo-pay');
  const [returnToProfile, setReturnToProfile] = useState(false);
  const [prefillInput, setPrefillInput] = useState<PurchaseCheckInput | null>(null);
  const [savedWithMom, setSavedWithMom] = useState<number>(0);

  const {
    state,
    monthlySummary,
    weeklyInsights,
    storageWarning,
    dismissStorageWarning,
    toastMessage,
    showToast,
    isOnline,
    setConsent,
    recordLastAnalysis,
    saveTransaction,
    deleteTransaction,
    updateSettings,
    resetToSample,
    clearAllData,
  } = useMomState();

  const navigateFromApp = useCallback((view: AppView) => {
    const target: PureAppView = view === 'overview' ? 'demo-pay' : view;
    setReturnToProfile(target !== 'demo-pay');
    setActiveView(target);
  }, []);

  const clearPrefill = useCallback(() => setPrefillInput(null), []);

  return (
    <div className="pure-app-viewport">
      <div className="pure-app-frame" id="main-content" role="application" aria-label="MomPay Demo app">
        {!isOnline && (
          <div className="pure-offline-strip" role="status">
            Offline · Running locally
          </div>
        )}

        {storageWarning && (
          <div className="pure-warning-strip" role="alert">
            <span>{storageWarning}</span>
            <button type="button" className="btn-link" onClick={dismissStorageWarning}>
              Dismiss
            </button>
          </div>
        )}

        {activeView === 'demo-pay' && (
          <DemoPayView
            settings={state.settings}
            momEnabled={state.consent.momEnabled}
            transactions={state.transactions}
            remainingBudget={monthlySummary.remainingBudget}
            savedWithMom={savedWithMom}
            startOnProfile={returnToProfile}
            onConsumedStartOnProfile={() => setReturnToProfile(false)}
            onToneChange={(tone) => updateSettings({ ...state.settings, tone })}
            onEnableMom={() => setConsent(true)}
            onDismissMom={() => setConsent(false)}
            onAnalyzed={recordLastAnalysis}
            onSaveTransaction={saveTransaction}
            onSkipped={(amount, merchant) => {
              setSavedWithMom((prev) => prev + amount);
              showToast(`Nice pause! Kept ${formatINR(amount)} by skipping ${merchant}.`);
            }}
            onNavigate={navigateFromApp}
            onCopyDemoShare={() => {
              const note =
                'MomPay Demo — Local Mom AI spending companion prototype (no real payments).';
              if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(note).catch(() => undefined);
              }
              showToast('Demo description copied to clipboard.');
            }}
          />
        )}

        {activeView !== 'demo-pay' && (
          <div className="pure-subview">
            <header className="gpay-sub-topbar pure-subview-bar">
              <button
                type="button"
                className="gpay-icon-btn"
                aria-label="Back to Profile"
                onClick={() => {
                  setReturnToProfile(true);
                  setActiveView('demo-pay');
                }}
              >
                ←
              </button>
              <strong className="pure-subview-title">{SUBVIEW_TITLES[activeView]}</strong>
              <span style={{ width: '38px' }} aria-hidden="true" />
            </header>

            <div className="pure-subview-scroll">
              {activeView === 'check' && (
                <PurchaseCheckView
                  settings={state.settings}
                  momEnabled={state.consent.momEnabled}
                  transactions={state.transactions}
                  prefillInput={prefillInput}
                  onClearPrefill={clearPrefill}
                  onEnableMom={() => setConsent(true)}
                  onAnalyzed={recordLastAnalysis}
                  onSaveTransaction={saveTransaction}
                  onRethink={() => showToast('Good pause, beta. Take all the time you need.')}
                />
              )}

              {activeView === 'history' && (
                <HistoryView
                  transactions={state.transactions}
                  insights={weeklyInsights}
                  onDelete={deleteTransaction}
                  onExported={(count) =>
                    showToast(`Exported ${count} transaction${count === 1 ? '' : 's'} to CSV.`)
                  }
                />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  settings={state.settings}
                  consent={state.consent}
                  onSaveSettings={updateSettings}
                  onToggleConsent={setConsent}
                  onResetToSample={resetToSample}
                  onClearAll={clearAllData}
                />
              )}
            </div>
          </div>
        )}

        <Toast message={toastMessage} />
      </div>
    </div>
  );
}

export default App;
