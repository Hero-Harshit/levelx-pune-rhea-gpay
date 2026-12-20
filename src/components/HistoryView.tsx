import { useMemo, useState } from 'react';
import { CATEGORY_LIST, getCategoryMeta } from '../constants/categories';
import { buildTransactionsCsv, triggerCsvDownload } from '../lib/csv';
import { formatDateTime, formatINR, frequencyLabel, needLabel } from '../lib/format';
import { getMonthStartMs } from '../lib/insights';
import { SourceBadge, VerdictBadge } from './Badges';
import { ConfirmDialog } from './ConfirmDialog';
import { CategoryGlyph, DownloadIcon, TrashIcon } from './Icons';
import type {
  CategoryId,
  DateRangeFilter,
  Transaction,
  VerdictFilter,
  WeeklyInsight,
} from '../types/mom';

interface HistoryViewProps {
  transactions: Transaction[];
  insights: WeeklyInsight[];
  onDelete: (id: string) => void;
  onExported: (count: number) => void;
}

const DAY_MS = 86_400_000;

export function HistoryView({ transactions, insights, onDelete, onExported }: HistoryViewProps) {
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryId>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    const now = Date.now();
    const monthStart = getMonthStartMs(now);

    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((tx) => {
        if (verdictFilter !== 'all' && tx.verdict !== verdictFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        const ts = new Date(tx.date).getTime();
        if (dateFilter === '7d' && now - ts > 7 * DAY_MS) return false;
        if (dateFilter === 'month' && ts < monthStart) return false;
        return true;
      });
  }, [transactions, verdictFilter, categoryFilter, dateFilter]);

  function handleExport() {
    if (filtered.length === 0) return;
    const csv = buildTransactionsCsv(filtered);
    triggerCsvDownload(csv, 'mom-ai-recorded-transactions.csv');
    onExported(filtered.length);
  }

  function resetFilters() {
    setVerdictFilter('all');
    setCategoryFilter('all');
    setDateFilter('all');
  }

  return (
    <div className="stack">
      {insights.length > 0 && (
        <section className="card" aria-label="Spending insights">
          <div className="card-header" style={{ marginBottom: '10px' }}>
            <div>
              <h2>Insights from your recorded data</h2>
              <p>Simple counts from the last 7 days.</p>
            </div>
          </div>
          <div className="insights-list">
            {insights.map((insight) => (
              <div key={insight.id} className={`insight-item ${insight.tone}`}>
                <span>{insight.text}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <article className="card">
        <div className="card-header">
          <div>
            <h2>Recorded transactions ({filtered.length})</h2>
            <p>Stored locally in this browser only. Sample items are clearly labeled.</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <DownloadIcon size={16} />
            Export CSV ({filtered.length})
          </button>
        </div>

        <div className="filter-bar">
          <div className="field">
            <label htmlFor="filter-verdict">Mom result</label>
            <select
              id="filter-verdict"
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value as VerdictFilter)}
            >
              <option value="all">All results</option>
              <option value="good">Looks okay</option>
              <option value="caution">Pause and think</option>
              <option value="risk">Impulse risk</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategoryId)}
            >
              <option value="all">All categories</option>
              {CATEGORY_LIST.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="filter-date">Date range</label>
            <select
              id="filter-date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateRangeFilter)}
            >
              <option value="all">All time</option>
              <option value="7d">Last 7 days</option>
              <option value="month">This month</option>
            </select>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
            Reset filters
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>
              {transactions.length === 0
                ? 'No transactions saved yet'
                : 'No transactions match these filters'}
            </h3>
            <p>
              {transactions.length === 0
                ? 'Check a purchase and save it to start tracking your spending reflections.'
                : 'Try adjusting or resetting your filters to view more records.'}
            </p>
            {transactions.length > 0 && (
              <button type="button" className="btn btn-soft btn-sm" onClick={resetFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div>
            {filtered.map((tx) => {
              const cat = getCategoryMeta(tx.category);
              const isExpanded = expandedId === tx.id;
              return (
                <div key={tx.id} className="history-item">
                  <div className="history-top">
                    <div className="tx-icon">
                      <CategoryGlyph category={tx.category} />
                    </div>
                    <div className="tx-main">
                      <div className="tx-title-line">
                        <span className="tx-title">{tx.merchant}</span>
                        <SourceBadge source={tx.source} />
                      </div>
                      <div className="tx-meta">
                        {cat.label} · {formatDateTime(tx.date)}
                        {tx.note ? ` · “${tx.note}”` : ''}
                      </div>
                    </div>
                    <div className="tx-right">
                      <span className="tx-amount">{formatINR(tx.amount)}</span>
                      <VerdictBadge verdict={tx.verdict} score={tx.risk} />
                    </div>
                    <div className="history-controls">
                      <button
                        type="button"
                        className="btn-link"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                      >
                        {isExpanded ? 'Hide audit' : 'Why?'}
                      </button>
                      <button
                        type="button"
                        className="btn-icon danger"
                        aria-label={`Delete ${tx.merchant} transaction`}
                        onClick={() => setDeleteTarget(tx)}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="history-details">
                      <div>
                        <strong>Mom&apos;s note:</strong> {tx.message || 'No message recorded.'}
                      </div>
                      <div style={{ color: 'var(--muted)' }}>
                        Need/want: <strong>{needLabel(tx.need)}</strong> · Frequency:{' '}
                        <strong>{frequencyLabel(tx.frequency)}</strong> · Engine v
                        {tx.assessmentVersion}
                      </div>
                      {tx.reasons.length > 0 && (
                        <div className="reasons-list">
                          {tx.reasons.map((r) => (
                            <div key={r.id} className="reason-row">
                              <div>
                                <strong>{r.title}</strong>
                                <span>{r.detail}</span>
                              </div>
                              <div className={`reason-impact ${r.kind}`}>
                                {r.impact > 0 ? `+${r.impact}` : r.impact}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </article>

      <p className="disclaimer">
        CSV export downloads directly to your device and neutralizes spreadsheet formula characters
        for safety.
      </p>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this transaction?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.merchant} (${formatINR(deleteTarget.amount)}) from your local browser history? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
