import React, { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { useReportPatient } from '@/hooks/useReportPatient';
import { facialAgeComparison, scarSeverity, facialSummaryMetrics } from '@/lib/reports/facialReportValues';
import { RadarAnalysisChart } from '@/components/reports/charts/RadarAnalysisChart';
import { Activity, CalendarClock, CheckCircle2, Moon, ShieldAlert, Sparkles, Sun, Stethoscope, X } from 'lucide-react';

/**
 * Phone-sized facial report for the Dermatoscope app. Reads the same saved
 * facial analysis the desktop report uses — only the layout differs.
 */

type Sev = 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';

const sevText: Record<Sev, string> = {
  excellent: 'text-scoring-excellent',
  good: 'text-scoring-good',
  average: 'text-scoring-average',
  poor: 'text-scoring-poor',
  critical: 'text-scoring-critical',
  neutral: 'text-muted-foreground',
};
const sevBg: Record<Sev, string> = {
  excellent: 'bg-scoring-excellent',
  good: 'bg-scoring-good',
  average: 'bg-scoring-average',
  poor: 'bg-scoring-poor',
  critical: 'bg-scoring-critical',
  neutral: 'bg-muted-foreground',
};

/** Score on a 0–100 scale → severity. */
const sev100 = (s?: number): Sev => {
  if (typeof s !== 'number') return 'neutral';
  if (s >= 85) return 'excellent';
  if (s >= 70) return 'good';
  if (s >= 50) return 'average';
  if (s >= 30) return 'poor';
  return 'critical';
};
const to100 = (s: any): number | undefined => {
  const n = typeof s === 'number' ? s : typeof s?.score === 'number' ? s.score : undefined;
  if (n == null) return undefined;
  return n <= 10 ? n * 10 : n;
};
const txt = (v: any): string => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join(', ');
  return v.assessment || v.summary || v.description || v.text || v.name || '';
};
const list = (v: any): string[] => {
  if (!v) return [];
  if (Array.isArray(v)) return v.map(txt).filter(Boolean);
  if (Array.isArray(v.items)) return v.items.map(txt).filter(Boolean);
  if (Array.isArray(v.steps)) return v.steps.map(txt).filter(Boolean);
  return [];
};
const pretty = (k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const REGIONS: Array<[string, string]> = [
  ['forehead', 'Forehead'],
  ['left_cheek', 'Left cheek'],
  ['right_cheek', 'Right cheek'],
  ['nose', 'Nose'],
  ['chin', 'Chin'],
  ['periocular', 'Eye area'],
];

const Bar: React.FC<{ label: string; score?: number; note?: string; lowerIsBetter?: boolean }> = ({ label, score, note, lowerIsBetter }) => {
  const s = sev100(lowerIsBetter && score !== undefined ? 100 - score : score);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-foreground">{label}</span>
        <span className={cn('font-semibold', sevText[s])}>{score != null ? Math.round(score) : '—'}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={cn('h-full rounded-full', sevBg[s])} style={{ width: `${Math.max(0, Math.min(100, score ?? 0))}%` }} />
      </div>
      {note && <p className="text-xs text-muted-foreground leading-snug">{note}</p>}
      {lowerIsBetter && score !== undefined && <p className={cn('text-xs', sevText[s])}>{scarSeverity(score / 10).label} presence</p>}
    </div>
  );
};

const Bullets: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="space-y-1.5">
    {items.map((r, i) => (
      <li key={i} className="flex gap-2 text-sm text-foreground">
        <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <span className="leading-snug">{r}</span>
      </li>
    ))}
  </ul>
);

interface Props {
  analysis: any;
  patientName?: string;
  createdAt?: string;
}

export const DermatoscopeFacialReport: React.FC<Props> = ({ analysis, patientName, createdAt }) => {
  const reportPatient = useReportPatient(analysis);
  const [zoom, setZoom] = useState<string | null>(null);
  const [region, setRegion] = useState<string>('forehead');
  const u = analysis?.unified_analysis_data ?? {};
  const exec = u.executive_summary ?? {};
  const overall: number | undefined =
    exec.overall_score ?? analysis?.overall_analysis?.overall_health_score ?? analysis?.overall_skin_score;
  const overallSev = sev100(overall);
  const bio = u.biological_age_assessment ?? {};
  const age = facialAgeComparison(bio.chronological_age, bio.biological_skin_age, reportPatient.patientAge);
  const scoring = u.comprehensive_scoring ?? {};
  const summaryMetrics = facialSummaryMetrics(scoring);
  const summaryChart = Object.entries(summaryMetrics).filter(([, value]) => Number.isFinite(value))
    .map(([key, value]) => ({ metric: pretty(key), value, fullMark: 100 }));
  const risk = u.risk_profiling ?? analysis?.risk_profiling ?? {};
  const treat = u.treatment_recommendations ?? analysis?.enhanced_treatment_data ?? {};
  const routines = u.daily_routines ?? {};
  const follow = u.follow_up_plan ?? analysis?.adaptive_followup ?? {};
  const procedures: string[] = list(analysis?.procedural_recommendations);

  const regions = useMemo(
    () =>
      REGIONS.map(([key, label]) => ({
        key,
        label,
        data: analysis?.[`${key}_analysis`] ?? u.regional_analysis?.[key] ?? u.regional_analysis?.[key === 'chin' ? 'chin_region' : key === 'nose' ? 'nose_profile' : key],
        image: analysis?.[`${key}_image_url`] ?? analysis?.image_metadata?.[key]?.imageUrl ?? (key === 'periocular' ? analysis?.primary_image_url : undefined),
      })).filter(r => r.data || r.image),
    [analysis, u]
  );
  const active = regions.find(r => r.key === region) ?? regions[0];

  const categories = Object.entries(scoring)
    .map(([k, v]: [string, any]) => {
      if (!v || typeof v !== 'object') return null;
      const subs = Object.values(v).map(to100).filter((n): n is number => typeof n === 'number');
      const own = to100(v);
      const score = own ?? (subs.length ? subs.reduce((a, b) => a + b, 0) / subs.length : undefined);
      return score == null ? null : { key: k, label: pretty(k), score, detail: v };
    })
    .filter(Boolean) as Array<{ key: string; label: string; score: number; detail: any }>;

  const risks = Object.entries(risk)
    .filter(([k, v]: [string, any]) => k !== 'procedural_suitability' && typeof v?.score === 'number')
    .map(([k, v]: [string, any]) => ({ label: pretty(k), score: to100(v)!, note: v.assessment as string }));

  const plan: Array<[string, string[]]> = [
    ['Now', list(treat.immediate_management)],
    ['Next few weeks', list(treat.short_term)],
    ['1–3 months', list(treat.medium_term)],
    ['Long term', list(treat.long_term_maintenance)],
  ].filter(([, l]) => (l as string[]).length > 0) as Array<[string, string[]]>;

  const morning = list(routines.morning_routine);
  const evening = list(routines.evening_routine);
  const followRows = Object.entries(follow)
    .map(([k, v]: [string, any]) => ({ label: pretty(k), timing: v?.timing, focus: v?.clinical_focus, needed: v?.needed }))
    .filter(r => r.timing && r.needed !== false);

  return (
    <div className="p-3 space-y-3 max-w-lg mx-auto">
      {/* Summary */}
      <Card className="overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Facial analysis</p>
              <h1 className="text-lg font-bold text-foreground truncate">{patientName || 'Patient'}</h1>
              {reportPatient.patientId && <p className="text-xs text-muted-foreground">Patient ID: {reportPatient.patientId}</p>}
              {createdAt && <p className="text-xs text-muted-foreground">{new Date(createdAt).toLocaleString()}</p>}
              <div className="flex flex-wrap gap-1.5 mt-2">
                {exec.assessment_level && <Badge variant="outline">{exec.assessment_level}</Badge>}
                {analysis?.triage_level && <Badge variant="outline" className="capitalize">Triage: {analysis.triage_level}</Badge>}
                {exec.treatment_priority && <Badge variant="outline">Priority: {exec.treatment_priority}</Badge>}
              </div>
            </div>
            {typeof overall === 'number' && (
              <div className="relative w-20 h-20 shrink-0">
                <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90">
                  <circle cx="18" cy="18" r="15.5" fill="none" className="stroke-muted" strokeWidth="3" />
                  <circle
                    cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" strokeLinecap="round"
                    className={cn(sevText[overallSev])} stroke="currentColor"
                    strokeDasharray={`${(overall / 100) * 97.4} 97.4`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-foreground leading-none">{Math.round(overall)}</span>
                  <span className="text-[9px] text-muted-foreground">/ 100</span>
                </div>
              </div>
            )}
          </div>

          {(bio.biological_skin_age != null || bio.chronological_age != null) && (
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="rounded-xl bg-muted/50 p-2.5 text-center">
                <p className="text-[10px] uppercase text-muted-foreground">Skin age</p>
                <p className="text-lg font-bold text-foreground">{age.skinAge ?? 'Not recorded'}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-2.5 text-center">
                <p className="text-[10px] uppercase text-muted-foreground">Actual age</p>
                <p className="text-lg font-bold text-foreground">{age.chronologicalAge ?? 'Not recorded'}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {(exec.prognosis || (exec.primary_concerns?.length ?? 0) > 0) && (
        <Card>
          <CardContent className="p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Summary</p>
            </div>
            {exec.prognosis && <p className="text-sm text-foreground leading-snug">{exec.prognosis}</p>}
            {list(exec.primary_concerns).length > 0 && (
              <>
                <p className="text-xs font-semibold text-muted-foreground pt-1">Main concerns</p>
                <Bullets items={list(exec.primary_concerns)} />
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        {Object.entries(summaryMetrics).map(([key, value]) => <Bar key={key} label={pretty(key)} score={Number.isFinite(value) ? value : undefined} />)}
      </div>
      {summaryChart.length >= 3 && <RadarAnalysisChart chartData={summaryChart} />}

      {/* Face areas */}
      {regions.length > 0 && active && (
        <Card>
          <CardContent className="p-3 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Face areas</p>
            <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-1">
              {regions.map(r => {
                const s = to100(r.data?.overall_score);
                return (
                  <button
                    key={r.key}
                    onClick={() => setRegion(r.key)}
                    className={cn(
                      'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium flex items-center gap-1.5',
                      active.key === r.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-foreground border-border'
                    )}
                  >
                    {r.label}
                    {s != null && <span className={cn('w-1.5 h-1.5 rounded-full', sevBg[sev100(s)])} />}
                  </button>
                );
              })}
            </div>
            {active.image && (
              <button onClick={() => setZoom(active.image)} className="block w-full">
                <img src={active.image} alt={active.label} className="w-full aspect-[4/3] object-cover rounded-xl border border-border" />
              </button>
            )}
            {active.data && (
              <div className="space-y-2">
                <Bar label={`${active.label} score`} score={to100(active.data.overall_score)} />
                {list(active.data.key_findings).length > 0 && <Bullets items={list(active.data.key_findings)} />}
                {active.data.treatment_focus && (
                  <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">Focus: </span>{active.data.treatment_focus}</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {categories.length > 0 && (
        <Card>
          <CardContent className="p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Skin scores</p>
            </div>
            <Accordion type="single" collapsible className="w-full">
              {categories.map(c => (
                <AccordionItem key={c.key} value={c.key} className="border-border">
                  <AccordionTrigger className="py-2 hover:no-underline">
                    <div className="flex-1 pr-2"><Bar label={c.label} score={c.score} lowerIsBetter={c.key === 'scar_typing'} /></div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2">
                    {Object.entries(c.detail).map(([k, v]: [string, any]) =>
                      to100(v) != null ? (
                        <Bar key={k} label={pretty(k)} score={to100(v)} note={txt(v)} lowerIsBetter={c.key === 'scar_typing'} />
                      ) : txt(v) ? (
                        <p key={k} className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{pretty(k)}: </span>{txt(v)}</p>
                      ) : null
                    )}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}

      {risks.length > 0 && (
        <Card>
          <CardContent className="p-3 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Risks (higher is safer)</p>
            </div>
            {risks.map(r => <Bar key={r.label} label={r.label} score={r.score} note={r.note} />)}
          </CardContent>
        </Card>
      )}

      {(plan.length > 0 || procedures.length > 0) && (
        <Card>
          <CardContent className="p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Treatment plan</p>
            </div>
            <Accordion type="single" collapsible defaultValue={plan[0]?.[0]}>
              {plan.map(([label, items]) => (
                <AccordionItem key={label} value={label} className="border-border">
                  <AccordionTrigger className="py-2 text-sm hover:no-underline">{label}</AccordionTrigger>
                  <AccordionContent><Bullets items={items} /></AccordionContent>
                </AccordionItem>
              ))}
              {procedures.length > 0 && (
                <AccordionItem value="procedures" className="border-border">
                  <AccordionTrigger className="py-2 text-sm hover:no-underline">In-clinic procedures</AccordionTrigger>
                  <AccordionContent><Bullets items={procedures} /></AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </CardContent>
        </Card>
      )}

      {(morning.length > 0 || evening.length > 0) && (
        <Card>
          <CardContent className="p-3 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Daily routine</p>
            {morning.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold flex items-center gap-1.5"><Sun className="w-4 h-4 text-primary" /> Morning</p>
                <ol className="list-decimal pl-5 space-y-1 text-sm text-foreground">{morning.map((s, i) => <li key={i}>{s}</li>)}</ol>
              </div>
            )}
            {evening.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold flex items-center gap-1.5"><Moon className="w-4 h-4 text-primary" /> Evening</p>
                <ol className="list-decimal pl-5 space-y-1 text-sm text-foreground">{evening.map((s, i) => <li key={i}>{s}</li>)}</ol>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {followRows.length > 0 && (
        <Card>
          <CardContent className="p-3 space-y-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Follow-up</p>
            </div>
            {followRows.map(r => (
              <div key={r.label} className="rounded-lg bg-muted/40 p-2.5">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="font-medium text-foreground">{r.label.replace(/ Followup| Maintenance/i, '')}</span>
                  <span className="text-primary font-semibold shrink-0">{r.timing}</span>
                </div>
                {r.focus && <p className="text-xs text-muted-foreground mt-1 leading-snug">{r.focus}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <p className="text-[11px] text-muted-foreground text-center px-4">
        AI-assisted assessment — to be reviewed by the treating doctor.
      </p>

      {zoom && (
        <div className="fixed inset-0 z-50 bg-foreground/90 flex items-center justify-center p-3" onClick={() => setZoom(null)}>
          <button className="absolute top-4 right-4 text-background" aria-label="Close"><X className="w-6 h-6" /></button>
          <img src={zoom} alt="Zoomed scan" className="max-w-full max-h-full rounded-xl" />
        </div>
      )}
    </div>
  );
};

export default DermatoscopeFacialReport;
