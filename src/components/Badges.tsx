import { sourceLabel, verdictLabel } from '../lib/format';
import type { DataSource, Verdict } from '../types/mom';

export function VerdictBadge({ verdict, score }: { verdict: Verdict; score?: number }) {
  return (
    <span className={`badge badge-${verdict}`}>
      {verdictLabel(verdict)}
      {typeof score === 'number' ? ` · ${score}` : ''}
    </span>
  );
}

export function SourceBadge({ source }: { source: DataSource }) {
  return <span className={`badge badge-source-${source}`}>{sourceLabel(source)}</span>;
}
