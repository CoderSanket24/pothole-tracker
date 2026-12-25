import { SEVERITY_META } from '../lib/format';
import type { SeverityLevel } from '../types/api';

interface SeverityBadgeProps {
  severity: SeverityLevel;
  score?: number;
  size?: 'sm' | 'md';
}

export function SeverityBadge({ severity, score, size = 'sm' }: SeverityBadgeProps) {
  const meta = SEVERITY_META[severity];
  const pad = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ${meta.bg} ${meta.text} ${meta.ring} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
      {score !== undefined && (
        <span className="font-mono font-medium opacity-75 tabular-nums">
          {score.toFixed(0)}
        </span>
      )}
    </span>
  );
}
