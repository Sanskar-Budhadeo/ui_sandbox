import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowUpRight, ArrowDownRight, Minus, Target, GitBranch, Calendar } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line } from 'recharts';
import { cn } from '@/lib/utils';
import { useCompareSafe } from '@/clinic-admin/components/CompareToggle';

export const KpiTile: React.FC<{
  label: string;
  value: string;
  delta?: number; // percent vs prior period
  spark?: number[];
  hint?: string;
  tone?: 'default' | 'good' | 'warn' | 'bad';
  /** Raw current numeric value, used for compare math. */
  rawValue?: number;
  /** Budget target for current period (used when CompareMode = budget). */
  budget?: number;
  /** Same metric for compare branch (used when CompareMode = branch). */
  branchValue?: number;
  branchLabel?: string;
  /** Formatter for rawValue/budget/branchValue when shown in compare sub-line. */
  format?: (n: number) => string;
}> = ({ label, value, delta, spark, hint, tone = 'default', rawValue, budget, branchValue, branchLabel, format }) => {
  const { mode } = useCompareSafe();

  const fmt = format ?? ((n: number) => n.toLocaleString('en-IN'));
  const pct = (cur: number, base: number) => (base ? ((cur - base) / Math.abs(base)) * 100 : 0);

  let compareDelta: number | undefined = delta;
  let compareLabel: React.ReactNode = null;

  if (mode === 'period' && delta !== undefined) {
    compareLabel = (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <Calendar className="w-3 h-3" /> vs prior period
      </span>
    );
  } else if (mode === 'budget' && rawValue !== undefined && budget && budget > 0) {
    compareDelta = pct(rawValue, budget);
    compareLabel = (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <Target className="w-3 h-3" /> target {fmt(budget)}
      </span>
    );
  } else if (mode === 'branch' && rawValue !== undefined && branchValue !== undefined) {
    compareDelta = pct(rawValue, branchValue);
    compareLabel = (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <GitBranch className="w-3 h-3" /> vs {branchLabel || 'compared branch'} ({fmt(branchValue)})
      </span>
    );
  }

  const trendUp = (compareDelta ?? 0) > 0;
  const trendDown = (compareDelta ?? 0) < 0;
  const toneColor =
    tone === 'good'
      ? 'text-scoring-good'
      : tone === 'warn'
      ? 'text-scoring-average'
      : tone === 'bad'
      ? 'text-scoring-poor'
      : 'text-foreground';

  return (
    <Card className="overflow-hidden border-stone-200 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <CardContent className="p-3.5">
        <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500 leading-tight">
          {label}
        </div>
        <div className="flex items-baseline justify-between gap-2 mt-1.5 flex-wrap">
          <div className={cn('text-xl font-bold tracking-tight whitespace-nowrap', toneColor)}>
            {value}
          </div>
          {compareDelta !== undefined && (
            <span
              className={cn(
                'text-[11px] font-medium inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded shrink-0',
                trendUp && 'bg-scoring-good/10 text-scoring-good',
                trendDown && 'bg-scoring-poor/10 text-scoring-poor',
                !trendUp && !trendDown && 'bg-stone-100 text-stone-600',
              )}
            >
              {trendUp ? <ArrowUpRight className="w-3 h-3" /> : trendDown ? <ArrowDownRight className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
              {Math.abs(compareDelta).toFixed(1)}%
            </span>
          )}
        </div>
        {hint && <div className="text-[11px] text-stone-500 mt-1 leading-tight">{hint}</div>}
        {compareLabel && <div className="mt-1">{compareLabel}</div>}
        {spark && spark.length > 1 && (
          <div className="h-10 mt-2 -mx-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={spark.map((v, i) => ({ i, v }))}>
                <Line type="monotone" dataKey="v" stroke="hsl(var(--primary))" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default KpiTile;
