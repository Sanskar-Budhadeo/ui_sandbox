import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { Activity, CheckCircle2, Droplets, Microscope, Sparkles, Stethoscope } from 'lucide-react';
import { TrichoScoreboardPanel } from '@/components/reports/hair/TrichoScoreboardPanel';

/** Phone-sized hair report for the Dermatoscope app (same saved data as desktop). */

type Sev = 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';
const sevText: Record<Sev, string> = {
  excellent: 'text-scoring-excellent', good: 'text-scoring-good', average: 'text-scoring-average',
  poor: 'text-scoring-poor', critical: 'text-scoring-critical', neutral: 'text-muted-foreground',
};
const sevBg: Record<Sev, string> = {
  excellent: 'bg-scoring-excellent', good: 'bg-scoring-good', average: 'bg-scoring-average',
  poor: 'bg-scoring-poor', critical: 'bg-scoring-critical', neutral: 'bg-muted-foreground',
};
const sev = (s?: number): Sev =>
  typeof s !== 'number' ? 'neutral' : s >= 85 ? 'excellent' : s >= 70 ? 'good' : s >= 50 ? 'average' : s >= 30 ? 'poor' : 'critical';
const num = (v: any): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
const list = (v: any): string[] =>
  Array.isArray(v) ? v.map(x => (typeof x === 'string' ? x : x?.name || x?.title || x?.text || '')).filter(Boolean) : [];
const pretty = (k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const Bar: React.FC<{ label: string; score?: number; suffix?: string }> = ({ label, score, suffix }) => {
  const s = sev(score);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-foreground">{label}</span>
        <span className={cn('font-semibold', sevText[s])}>{score != null ? `${Math.round(score)}${suffix ?? ''}` : '—'}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={cn('h-full rounded-full', sevBg[s])} style={{ width: `${Math.max(0, Math.min(100, score ?? 0))}%` }} />
      </div>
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
const Section: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <Card>
    <CardContent className="p-3 space-y-3">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-primary" />
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      </div>
      {children}
    </CardContent>
  </Card>
);

const REGIONS = [
  { key: 'frontal', label: 'Front' }, { key: 'crown', label: 'Crown' },
  { key: 'left_side', label: 'Left' }, { key: 'right_side', label: 'Right' },
  { key: 'back', label: 'Back' }, { key: 'macro', label: 'Close-up' },
];

interface Props { analysis: any; patientName?: string; createdAt?: string; images?: string[] }

export const DermatoscopeHairReport: React.FC<Props> = ({ analysis, patientName, createdAt, images = [] }) => {
  // Hair scans are saved in a few shapes; read top-level first, then nested.
  const d = { ...(analysis?.analysis_data ?? {}), ...(analysis ?? {}) };
  const overall = num(d.overall_health_score ?? d.overall_hair_health_score);
  const scalp = d.enhanced_scalp_metrics ?? {};
  const metrics: Array<{ metric: string; value: number }> = Array.isArray(d.scalp_health_metrics) ? d.scalp_health_metrics : [];
  const phases = d.growth_phase_distribution ?? {};
  const regional = d.regional_density ?? {};
  const findings = list(d.section_rationales?.key_findings);
  const insights = d.actionable_insights ?? {};
  const facts: Array<[string, any]> = [
    ['Hair type', d.hair_type], ['Density', d.density], ['Thickness', d.strand_thickness],
    ['Porosity', d.porosity], ['Elasticity', d.elasticity], ['Damage', d.damage_level],
    ['Scalp', d.scalp_condition], ['Treated', d.chemical_treatment],
  ].filter(([, v]) => typeof v === 'string' && v) as Array<[string, string]>;
  const dandruff = d.dandruff_analysis;

  // Doctor-scan (multi-view) hair reports
  const oa = d.overall_analysis ?? {};
  const dx = oa.primary_diagnosis;
  const diffs: any[] = Array.isArray(oa.differential_diagnoses) ? oa.differential_diagnoses : [];
  const cca = oa.comprehensive_clinical_assessment ?? {};
  const ebr = oa.evidence_based_recommendations ?? {};
  const fup = oa.follow_up_protocol ?? {};
  const regions = REGIONS.filter(r => d[`${r.key}_analysis`] || d[`${r.key}_image_url`]);
  const [region, setRegion] = useState(regions[0]?.key);
  const cur = regions.find(r => r.key === region);
  const curA = cur ? d[`${cur.key}_analysis`] ?? {} : {};
  const curImg = cur ? d[`${cur.key}_image_url`] : undefined;
  const treatments: any[] = Array.isArray(ebr.first_line_treatments) ? ebr.first_line_treatments : [];
  const severity = cca.severity_grading?.overall_severity;
  const stage = cca.pattern_analysis?.progression_stage;

  return (
    <div className="p-3 space-y-3 max-w-lg mx-auto">
      <Card>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Hair & scalp analysis</p>
              <h1 className="text-lg font-bold text-foreground truncate">{patientName || 'Patient'}</h1>
              {createdAt && <p className="text-xs text-muted-foreground">{new Date(createdAt).toLocaleString()}</p>}
              {d.health_status && <p className="text-sm text-foreground mt-2 leading-snug">{d.health_status}</p>}
            </div>
            {overall != null && (
              <div className="relative w-20 h-20 shrink-0">
                <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90">
                  <circle cx="18" cy="18" r="15.5" fill="none" className="stroke-muted" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" strokeLinecap="round"
                    className={sevText[sev(overall)]} stroke="currentColor" strokeDasharray={`${(overall / 100) * 97.4} 97.4`} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-foreground leading-none">{Math.round(overall)}</span>
                  <span className="text-[9px] text-muted-foreground">/ 100</span>
                </div>
              </div>
            )}
          </div>
          {(d.growth_rate != null || d.breakage_rate != null || d.hair_diameter?.average != null) && (
            <div className="grid grid-cols-3 gap-2 mt-3">
              {[
                ['Growth', d.growth_rate != null ? `${d.growth_rate} cm/mo` : '—'],
                ['Breakage', d.breakage_rate != null ? `${d.breakage_rate}%` : '—'],
                ['Diameter', d.hair_diameter?.average != null ? `${d.hair_diameter.average} µm` : '—'],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-muted/50 p-2 text-center">
                  <p className="text-[10px] uppercase text-muted-foreground">{l}</p>
                  <p className="text-sm font-bold text-foreground">{v}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TrichoScoreboardPanel analysis={analysis} />


      {dx?.name && (
        <Section icon={Stethoscope} title="Diagnosis">
          <p className="text-base font-semibold text-foreground leading-snug">{dx.name}</p>
          {(severity || stage) && (
            <div className="flex flex-wrap gap-1.5">
              {severity && <Badge variant="outline">{severity}</Badge>}
              {stage && <Badge variant="outline">{stage}</Badge>}
            </div>
          )}
          {d.clinical_rationale && <p data-clinical-only className="text-sm text-muted-foreground leading-snug">{d.clinical_rationale}</p>}
          {diffs.length > 0 && (
            <div data-clinical-only className="pt-1">
              <p className="text-[11px] uppercase text-muted-foreground mb-1">Also consider</p>
              <div className="flex flex-wrap gap-1.5">{diffs.map((x, i) => <Badge key={i} variant="secondary">{x?.name || String(x)}</Badge>)}</div>
            </div>
          )}
        </Section>
      )}

      {regions.length > 0 && (
        <Section icon={Microscope} title="Scalp areas">
          <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
            {regions.map(r => {
              const sc = num(d[`${r.key}_analysis`]?.region_health_score);
              return (
                <button key={r.key} onClick={() => setRegion(r.key)}
                  className={cn('shrink-0 rounded-full px-3 py-1 text-xs border', region === r.key ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-foreground')}>
                  {r.label}{sc != null ? ` · ${sc}` : ''}
                </button>
              );
            })}
          </div>
          {curImg && <img src={curImg} alt={cur?.label} className="w-full aspect-[4/3] object-cover rounded-xl border border-border" />}
          {num(curA.region_health_score) != null && <Bar label="Area health" score={num(curA.region_health_score)} />}
          {curA.clinical_rationale && <p data-clinical-only className="text-sm text-foreground leading-snug">{curA.clinical_rationale}</p>}
        </Section>
      )}

      {images.length > 0 && regions.length === 0 && (
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1">
          {images.map((src, i) => (
            <img key={i} src={src} alt={`Hair scan ${i + 1}`} className="w-40 h-32 shrink-0 object-cover rounded-xl border border-border" />
          ))}
        </div>
      )}

      {(findings.length > 0 || d.microscopic_analysis) && (
        <Section icon={Stethoscope} title="Findings">
          {findings.length > 0 && <Bullets items={findings} />}
          {d.microscopic_analysis && (
            <p data-clinical-only className="text-xs text-muted-foreground leading-snug"><Microscope className="w-3.5 h-3.5 inline mr-1" />{d.microscopic_analysis}</p>
          )}
        </Section>
      )}

      {facts.length > 0 && (
        <Section icon={Activity} title="Hair profile">
          <div className="grid grid-cols-2 gap-2">
            {facts.map(([l, v]) => (
              <div key={l} className="rounded-lg bg-muted/40 p-2">
                <p className="text-[10px] uppercase text-muted-foreground">{l}</p>
                <p className="text-xs text-foreground leading-snug">{v}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {(metrics.length > 0 || Object.keys(scalp).length > 0) && (
        <Section icon={Droplets} title="Scalp health">
          {num(scalp.overall_scalp_score) != null && <Bar label="Overall scalp" score={num(scalp.overall_scalp_score)} />}
          {metrics.map(m => <Bar key={m.metric} label={m.metric} score={num(m.value)} />)}
          {metrics.length === 0 &&
            Object.entries(scalp)
              .filter(([k, v]) => k !== 'overall_scalp_score' && k !== 'ph_balance' && num(v) != null)
              .map(([k, v]) => <Bar key={k} label={pretty(k)} score={num(v)} />)}
          {num(scalp.ph_balance) != null && <p className="text-xs text-muted-foreground">Scalp pH: {scalp.ph_balance}</p>}
          {dandruff?.severity && (
            <Badge variant="outline" className="capitalize">Dandruff: {dandruff.severity}{dandruff.type ? ` · ${String(dandruff.type).replace(/_/g, ' ')}` : ''}</Badge>
          )}
        </Section>
      )}

      {(Object.keys(phases).length > 0 || Object.keys(regional).length > 0) && (
        <Section icon={Activity} title="Growth & density">
          {Object.entries(phases).map(([k, v]) => <Bar key={k} label={pretty(k)} score={num(v)} suffix="%" />)}
          {Object.keys(regional).length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {Object.entries(regional).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-muted/40 p-2 text-center">
                  <p className="text-[10px] uppercase text-muted-foreground">{pretty(k)}</p>
                  <p className="text-xs font-semibold text-foreground">{String(v)}</p>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {(list(d.recommended_treatments).length > 0 || list(d.salon_procedures).length > 0 || list(d.care_tips).length > 0 || list(d.recommendations).length > 0) && (
        <Section icon={Sparkles} title="Treatment plan">
          <Accordion type="single" collapsible defaultValue="treat">
            {[
              ['treat', 'Treatments', [...list(d.recommended_treatments), ...list(d.recommendations)]],
              ['clinic', 'In-clinic procedures', list(d.salon_procedures)],
              ['care', 'Home care', list(d.care_tips)],
              ['short', 'Short-term goals', list(insights.short_term_goals)],
              ['long', 'Long-term goals', list(insights.long_term_goals)],
            ]
              .filter(([, , items]) => (items as string[]).length > 0)
              .map(([key, label, items]) => (
                <AccordionItem key={key as string} value={key as string} className="border-border">
                  <AccordionTrigger className="py-2 text-sm hover:no-underline">{label as string}</AccordionTrigger>
                  <AccordionContent><Bullets items={items as string[]} /></AccordionContent>
                </AccordionItem>
              ))}
          </Accordion>
        </Section>
      )}

      {(treatments.length > 0 || list(ebr.contraindications).length > 0) && (
        <Section icon={Sparkles} title="Recommended plan">
          <Accordion type="single" collapsible defaultValue="t0">
            {treatments.map((t, i) => (
              <AccordionItem key={i} value={`t${i}`} className="border-border">
                <AccordionTrigger className="py-2 text-sm text-left hover:no-underline">{t.treatment || t.name}</AccordionTrigger>
                <AccordionContent className="space-y-1 text-xs text-muted-foreground">
                  {t.evidence_level && <p>Evidence: {t.evidence_level}</p>}
                  {t.expected_timeline && <p>Timeline: {t.expected_timeline}</p>}
                </AccordionContent>
              </AccordionItem>
            ))}
            {list(ebr.contraindications).length > 0 && (
              <AccordionItem value="ci" className="border-border">
                <AccordionTrigger className="py-2 text-sm hover:no-underline">Precautions</AccordionTrigger>
                <AccordionContent><Bullets items={list(ebr.contraindications)} /></AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </Section>
      )}

      {(fup.response_evaluation || list(fup.clinical_endpoints).length > 0) && (
        <Section icon={Activity} title="Follow-up">
          {fup.response_evaluation && <p className="text-sm text-foreground leading-snug">{fup.response_evaluation}</p>}
          {list(fup.clinical_endpoints).length > 0 && <Bullets items={list(fup.clinical_endpoints)} />}
        </Section>
      )}

      <p className="text-[11px] text-muted-foreground text-center px-4">AI-assisted assessment — to be reviewed by the treating doctor.</p>
    </div>
  );
};

export default DermatoscopeHairReport;
