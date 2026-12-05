import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Activity, MapPin, Droplets } from 'lucide-react';
import {
  buildTrichoScoreboard,
  REGION_KEYS,
  STATUS_LABEL,
  statusFor,
  type ParamStatus,
} from './trichoScoreboard';

const tone: Record<ParamStatus, string> = {
  healthy: 'bg-scoring-excellent',
  attention: 'bg-scoring-average',
  priority: 'bg-scoring-poor',
  insufficient: 'bg-muted-foreground/30',
};
const text: Record<ParamStatus, string> = {
  healthy: 'text-scoring-excellent',
  attention: 'text-scoring-average',
  priority: 'text-scoring-poor',
  insufficient: 'text-muted-foreground',
};

const fmt = (v: number | null) => (v == null ? '—' : v.toFixed(1));

const Ring: React.FC<{ value: number | null }> = ({ value }) => {
  const pct = value == null ? 0 : value / 10;
  const r = 52;
  const c = 2 * Math.PI * r;
  const st = statusFor(value);
  return (
    <div className="relative w-36 h-36 shrink-0">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r={r} className="stroke-muted" strokeWidth="10" fill="none" />
        <circle
          cx="60" cy="60" r={r} fill="none" strokeWidth="10" strokeLinecap="round"
          className={cn(text[st], 'stroke-current transition-all')}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-foreground">{fmt(value)}</span>
        <span className="text-xs text-muted-foreground">out of 10</span>
      </div>
    </div>
  );
};

interface Props {
  analysis: any;
  compact?: boolean; // patient view: no regional matrix
}

export const TrichoScoreboardPanel: React.FC<Props> = ({ analysis, compact }) => {
  const board = useMemo(() => buildTrichoScoreboard(analysis), [analysis]);
  const [selected, setSelected] = useState(board.params[0]?.key);
  const sel = board.params.find((p) => p.key === selected);
  const images: Record<string, string | undefined> = {
    frontal: analysis?.frontal_image_url,
    crown: analysis?.crown_image_url,
    left_side: analysis?.left_side_image_url,
    right_side: analysis?.right_side_image_url,
    back: analysis?.back_image_url,
  };

  return (
    <div className="space-y-6">
      {/* Executive scalp score */}
      <Card className="rounded-2xl">
        <CardContent className="p-6 flex flex-col md:flex-row gap-6 items-center">
          <Ring value={board.overall} />
          <div className="flex-1 space-y-3 w-full">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Overall scalp score</p>
              <h3 className="text-2xl font-semibold text-foreground">{STATUS_LABEL[statusFor(board.overall)]}</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {board.scalpType && (
                <Badge variant="outline" className="gap-1"><Droplets className="w-3 h-3" /> Scalp type: {board.scalpType}</Badge>
              )}
              {board.vulnerableRegion && (
                <Badge variant="outline" className="gap-1"><MapPin className="w-3 h-3" /> Most vulnerable: {board.vulnerableRegion}</Badge>
              )}
              {board.source === 'derived' && (
                <Badge variant="secondary">Scores derived from regional findings</Badge>
              )}
            </div>
            {!compact && (
              <div className="grid grid-cols-5 gap-2 pt-2">
                {REGION_KEYS.map(({ key, label }) => {
                  const v = board.regionScores[key];
                  const st = statusFor(v);
                  return (
                    <div key={key} className="text-center rounded-lg border border-border p-2">
                      <div className={cn('text-lg font-bold', text[st])}>{fmt(v)}</div>
                      <div className="text-[11px] text-muted-foreground">{label}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Parameter scoreboard */}
      <Card className="rounded-2xl">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="w-5 h-5 text-primary" /> Trichoscopy scoreboard
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {board.params.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setSelected(p.key)}
              className={cn(
                'w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                selected === p.key && !compact ? 'bg-accent' : 'hover:bg-muted'
              )}
            >
              <span className="w-40 sm:w-48 text-sm font-medium text-foreground truncate">{p.label}</span>
              <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
                <div className={cn('h-full rounded-full', tone[p.status])} style={{ width: `${(p.score ?? 0) * 10}%` }} />
              </div>
              <span className={cn('w-10 text-right text-sm font-semibold', text[p.status])}>{fmt(p.score)}</span>
              <span className={cn('hidden sm:inline w-32 text-xs text-right', text[p.status])}>{STATUS_LABEL[p.status]}</span>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Parameter deep dive with regional comparison */}
      {!compact && sel && (
        <Card className="rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex flex-wrap items-center gap-2">
              {sel.label}
              <Badge variant="outline" className={text[sel.status]}>{STATUS_LABEL[sel.status]}</Badge>
              {sel.value && <span className="text-sm font-normal text-muted-foreground">{sel.value}</span>}
            </CardTitle>
            {sel.note && <p className="text-sm text-muted-foreground">{sel.note}</p>}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {REGION_KEYS.map(({ key, label }) => {
                const v = sel.regions[key];
                const st = statusFor(v);
                return (
                  <div key={key} className="rounded-xl border border-border overflow-hidden bg-card">
                    <div className="aspect-square bg-muted">
                      {images[key] ? (
                        <img src={images[key]} alt={`${label} region`} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">No image</div>
                      )}
                    </div>
                    <div className="p-2 flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground">{label}</span>
                      <span className={cn('text-sm font-bold', text[st])}>{v == null ? 'Insufficient' : v.toFixed(1)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default TrichoScoreboardPanel;
