import { getCategoryMeta } from '../constants/categories';
import { frequencyLabel, needLabel, sourceLabel, verdictLabel } from './format';
import type { Transaction } from '../types/mom';

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before RFC 4180 quoting.
 */
export function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildTransactionsCsv(transactions: Transaction[]): string {
  const header = [
    'Merchant',
    'Amount INR',
    'Category',
    'Date',
    'Data Source',
    'Need or Want',
    'Frequency',
    'Mom Verdict',
    'Impulse Score',
    'Assessment Version',
    'Context Note',
  ];

  const rows = transactions.map((tx) => [
    tx.merchant,
    tx.amount,
    getCategoryMeta(tx.category).label,
    tx.date,
    sourceLabel(tx.source),
    needLabel(tx.need),
    frequencyLabel(tx.frequency),
    verdictLabel(tx.verdict),
    tx.risk,
    tx.assessmentVersion,
    tx.note,
  ]);

  return [header, ...rows]
    .map((row) => row.map(sanitizeCsvCell).join(','))
    .join('\r\n');
}

export function triggerCsvDownload(csv: string, filename = 'mom-ai-transactions.csv'): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
