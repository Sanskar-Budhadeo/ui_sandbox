import React from 'react';
import { format } from 'date-fns';

type Tone = 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';

interface Metric {
  label: string;
  value: string;
  tone?: Tone;
  hint?: string;
}

interface Props {
  metrics: Metric[];
  action?: React.ReactNode;
}

const toneDot: Record<Tone, string> = {
  excellent: 'bg-scoring-excellent',
  good: 'bg-scoring-good',
  average: 'bg-scoring-average',
  poor: 'bg-scoring-poor',
  critical: 'bg-scoring-critical',
  neutral: 'bg-muted-foreground/40',
};

export const MetricsStrip: React.FC<Props> = ({ metrics, action }) => {
  return (
    <div className="flex flex-wrap items-stretch gap-2 rounded-lg border border-border bg-card p-2">
      {metrics.map((m, i) => (
        <div
          key={i}
          className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/30 border border-border/60 min-w-0"
          title={m.hint}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${toneDot[m.tone || 'neutral']}`} />
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium whitespace-nowrap">
            {m.label}
          </span>
          <span className="text-sm font-semibold text-foreground truncate">{m.value}</span>
        </div>
      ))}
      {action && <div className="ml-auto flex items-center">{action}</div>}
    </div>
  );
};

export const formatShortDate = (d?: string | null) =>
  d ? format(new Date(d), 'dd MMM') : '—';
