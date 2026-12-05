import React from 'react';

interface Stat { label: string; value: React.ReactNode; warn?: boolean }
interface Props {
  eyebrow: string;
  value: React.ReactNode;
  caption: string;
  icon: React.ElementType;
  stats?: Stat[];
}

/** Signature Emerald Noir summary card, shared by Wallet-style tabs. */
const NoirHeroCard: React.FC<Props> = ({ eyebrow, value, caption, icon: Icon, stats = [] }) => (
  <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-6 shadow-xl">
    <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-emerald-500/25 blur-3xl animate-pulse" />
    <div className="absolute bottom-0 left-10 h-24 w-24 rounded-full bg-emerald-500/15 blur-2xl" />
    <div className="relative flex items-start justify-between">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-emerald-400">{eyebrow}</p>
        <p className="mt-3 text-4xl font-bold text-primary-foreground">{value}</p>
        <p className="text-sm text-primary-foreground/60">{caption}</p>
      </div>
      <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3">
        <Icon className="h-6 w-6 text-emerald-400" />
      </div>
    </div>
    {stats.length > 0 && (
      <div className={`relative mt-5 grid gap-3 ${stats.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2">
            <p className="text-xs text-primary-foreground/60">{s.label}</p>
            <p className={`font-semibold ${s.warn ? 'text-destructive' : 'text-emerald-400'}`}>{s.value}</p>
          </div>
        ))}
      </div>
    )}
  </div>
);

export default NoirHeroCard;
