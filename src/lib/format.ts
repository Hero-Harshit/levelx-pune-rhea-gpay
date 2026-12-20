import { CAUTION_LABELS } from '../constants/defaults';
import type { CautionLevel, DataSource, FrequencyType, NeedType, Tone, Verdict } from '../types/mom';

export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function verdictLabel(verdict: Verdict): string {
  if (verdict === 'good') return 'Looks okay';
  if (verdict === 'risk') return 'Impulse risk';
  return 'Pause and think';
}

export function sourceLabel(source: DataSource): string {
  if (source === 'sample') return 'Sample data';
  if (source === 'connected') return 'Connected with permission';
  return 'Manually added';
}

export function toneLabel(tone: Tone): string {
  if (tone === 'gentle') return 'Gentle';
  if (tone === 'strict') return 'Strict';
  return 'Balanced';
}

export function toneDescription(tone: Tone): string {
  if (tone === 'gentle') return 'Warm, supportive, and non-judgmental';
  if (tone === 'strict') return 'Firm and concise, never shaming';
  return 'Caring, direct, and lightly honest';
}

export function cautionLabel(caution: CautionLevel): string {
  return CAUTION_LABELS[caution] ?? 'Balanced';
}

export function needLabel(need: NeedType): string {
  if (need === 'need') return 'Need';
  if (need === 'want') return 'Want';
  return 'Unsure';
}

export function frequencyLabel(frequency: FrequencyType): string {
  if (frequency === 'daily') return 'Almost daily';
  if (frequency === 'weekly') return 'A few times a week';
  return 'First time / rarely';
}

export function createId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${random}`;
}
