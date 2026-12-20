import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createId } from '../lib/format';
import { getMonthlySummary, getWeeklyInsights } from '../lib/insights';
import {
  createEmptyState,
  createSampleState,
  loadState,
  saveState,
} from '../lib/storage';
import type { AssessmentResult, MomSettings, MomState, Transaction } from '../types/mom';

export interface SaveTransactionOutcome {
  status: 'saved' | 'duplicate';
  transaction?: Transaction;
}

export function useMomState() {
  const [loaded] = useState(() => loadState());
  const [state, setState] = useState<MomState>(loaded.state);
  const [storageWarning, setStorageWarning] = useState<string | null>(loaded.warning);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const commit = useCallback((updater: (prev: MomState) => MomState) => {
    setState((prev) => {
      const next = updater(prev);
      const result = saveState(next);
      if (!result.ok) {
        setStorageWarning(result.error);
      }
      return next;
    });
  }, []);

  const setConsent = useCallback(
    (enabled: boolean) => {
      commit((prev) => ({
        ...prev,
        consent: {
          momEnabled: enabled,
          updatedAt: new Date().toISOString(),
        },
      }));
      showToast(
        enabled
          ? 'Mom AI enabled. Everything stays in this browser.'
          : 'Mom AI paused. You can re-enable it anytime in Settings.'
      );
    },
    [commit, showToast]
  );

  const recordLastAnalysis = useCallback(
    (result: AssessmentResult) => {
      commit((prev) => ({ ...prev, lastAnalysis: result }));
    },
    [commit]
  );

  const saveTransaction = useCallback(
    (assessment: AssessmentResult): SaveTransactionOutcome => {
      let outcome: SaveTransactionOutcome = { status: 'duplicate' };
      commit((prev) => {
        if (prev.transactions.some((tx) => tx.assessmentId === assessment.assessmentId)) {
          outcome = { status: 'duplicate' };
          return prev;
        }
        const tx: Transaction = {
          id: createId('tx'),
          assessmentId: assessment.assessmentId,
          assessmentVersion: assessment.assessmentVersion,
          merchant: assessment.merchant,
          amount: assessment.amount,
          category: assessment.category,
          date: new Date().toISOString(),
          source: 'manual',
          alreadyBought: assessment.input.alreadyBought,
          need: assessment.input.need,
          frequency: assessment.input.frequency,
          note: assessment.input.reason,
          risk: assessment.score,
          verdict: assessment.verdict,
          message: assessment.message,
          reasons: assessment.reasons,
        };
        outcome = { status: 'saved', transaction: tx };
        return {
          ...prev,
          transactions: [tx, ...prev.transactions],
          lastAnalysis: assessment,
        };
      });
      if (outcome.status === 'saved') {
        showToast(`${assessment.merchant} saved to your recorded history.`);
      } else {
        showToast('This purchase check is already saved.');
      }
      return outcome;
    },
    [commit, showToast]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
      }));
      showToast('Transaction removed from this browser.');
    },
    [commit, showToast]
  );

  const updateSettings = useCallback(
    (nextSettings: MomSettings) => {
      commit((prev) => ({
        ...prev,
        settings: { ...nextSettings },
      }));
      showToast('Mom AI preferences saved.');
    },
    [commit, showToast]
  );

  const resetToSample = useCallback(() => {
    commit(() => createSampleState());
    setStorageWarning(null);
    showToast('Sample data restored.');
  }, [commit, showToast]);

  const clearAllData = useCallback(() => {
    commit((prev) => createEmptyState(prev.consent.momEnabled));
    setStorageWarning(null);
    showToast('All recorded Mom AI data cleared.');
  }, [commit, showToast]);

  const monthlySummary = useMemo(
    () => getMonthlySummary(state.transactions, state.settings),
    [state.transactions, state.settings]
  );

  const weeklyInsights = useMemo(
    () => getWeeklyInsights(state.transactions),
    [state.transactions]
  );

  return {
    state,
    monthlySummary,
    weeklyInsights,
    storageWarning,
    dismissStorageWarning: () => setStorageWarning(null),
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
  };
}
