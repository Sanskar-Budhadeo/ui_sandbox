import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export const CHART_COLORS = [1, 2, 3, 4, 5, 6].map((n) => `hsl(var(--chart-${n}))`);

export const inr = (v: number) =>
  `₹${Math.round(v || 0).toLocaleString('en-IN')}`;
export const inrShort = (v: number) => {
  const n = Math.abs(v || 0);
  if (n >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`;
  if (n >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`;
  return `₹${Math.round(v || 0)}`;
};

/** Signature noir hero with emerald orbs, shared by every 360° screen. */
export function Hero360({ eyebrow, title, accent, meta, actions }: {
  eyebrow: string; title: string; accent?: string; meta?: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-6 md:p-8 shadow-xl">
      <div className="pointer-events-none absolute -top-16 -right-10 h-56 w-56 rounded-full bg-emerald-500/25 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-emerald-500/15 blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
      <div className="pointer-events-none absolute top-6 left-6 h-24 w-24 rounded-full bg-emerald-500/10 blur-xl animate-pulse" style={{ animationDelay: '2s' }} />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-body-xs uppercase tracking-[0.3em] text-emerald-400">
            {eyebrow}
          </span>
          <h1 className="mt-3 text-2xl md:text-3xl font-semibold text-white">
            {title} {accent && <span className="text-emerald-400">{accent}</span>}
          </h1>
          {meta && <div className="mt-2 flex flex-wrap gap-2 text-sm text-white/60">{meta}</div>}
        </motion.div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function MetaPill({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-white/70">{children}</span>;
}

export function KpiTile({ icon: Icon, label, value, sub, tone = 1, index = 0 }: {
  icon: LucideIcon; label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: number; index?: number;
}) {
  const color = `hsl(var(--chart-${tone}))`;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: index * 0.06 }}>
      <Card className="relative overflow-hidden rounded-2xl border-border/60 hover:shadow-lg transition-shadow">
        <div className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: `hsl(var(--chart-${tone}) / 0.12)`, color }}>
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">{value}</p>
          {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function ChartCard({ title, subtitle, children, className, height = 260 }: {
  title: string; subtitle?: string; children: React.ReactNode; className?: string; height?: number;
}) {
  return (
    <Card className={cn('rounded-2xl border-border/60', className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardHeader>
      <CardContent><div style={{ height }}>{children}</div></CardContent>
    </Card>
  );
}

export function EmptyChart({ text = 'No data in this period yet' }: { text?: string }) {
  return <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">{text}</div>;
}

/** Glassy tooltip used by all charts. */
export function ChartTooltip({ active, payload, label, money }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border/60 bg-card/95 px-3 py-2 text-xs shadow-xl backdrop-blur-sm">
      {label != null && <p className="mb-1 font-medium text-foreground">{label}</p>}
      {payload.map((p: any) => (
        <div key={p.dataKey ?? p.name} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-medium tabular-nums text-foreground">{money ? inr(p.value) : p.value}</span>
        </div>
      ))}
    </div>
  );
}
