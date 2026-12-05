import React from 'react';
import { PrintReportLayout } from '@/components/reports/print/PrintReportLayout';
import { SkinAnalysis } from '@/types/skin-analysis';
import {
  buildComprehensiveTiles,
  buildZoneTiles,
  extractRoutines,
  getAvgConfidence,
  getScoringTier,
  normalizeSunDamageSigns,
} from '../skin-helpers';
import type { ScoringTier } from '../skin-helpers';

interface Props {
  analysis: SkinAnalysis;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
}

/* ------------------------------------------------------------------ */
/* Color palette — literal hex so html2canvas renders correctly       */
/* ------------------------------------------------------------------ */
const TIER_COLORS: Record<ScoringTier, { bg: string; text: string; border: string; bar: string; label: string }> = {
  excellent: { bg: '#ecfdf5', text: '#047857', border: '#10b981', bar: '#10b981', label: 'Excellent' },
  good:      { bg: '#f7fee7', text: '#4d7c0f', border: '#84cc16', bar: '#84cc16', label: 'Good' },
  average:   { bg: '#fffbeb', text: '#b45309', border: '#f59e0b', bar: '#f59e0b', label: 'Average' },
  poor:      { bg: '#fef2f2', text: '#b91c1c', border: '#ef4444', bar: '#ef4444', label: 'Poor' },
  critical:  { bg: '#fef2f2', text: '#991b1b', border: '#dc2626', bar: '#dc2626', label: 'Critical' },
  neutral:   { bg: '#f3f4f6', text: '#374151', border: '#9ca3af', bar: '#9ca3af', label: 'No score' },
};

const tierFor = (score?: number | null) => TIER_COLORS[getScoringTier(score)];

/* ------------------------------------------------------------------ */
/* Reusable building blocks                                           */
/* ------------------------------------------------------------------ */

const SectionTitle: React.FC<{ children: React.ReactNode; subtitle?: string }> = ({ children, subtitle }) => (
  <div style={{ marginBottom: '10pt', paddingBottom: '4pt', borderBottom: '1pt solid #111827' }}>
    <h2 style={{
      fontSize: '11pt',
      fontWeight: 700,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: '#111827',
      margin: 0,
    }}>
      {children}
    </h2>
    {subtitle && (
      <p style={{ margin: '2pt 0 0 0', fontSize: '8pt', color: '#6b7280' }}>{subtitle}</p>
    )}
  </div>
);

const Section = React.forwardRef<HTMLElement, { title: React.ReactNode; subtitle?: string; children: React.ReactNode }>(
  ({ title, subtitle, children }, ref) => (
    <section
      ref={ref}
      className="page-break-avoid"
      style={{ marginTop: '16pt', breakInside: 'avoid', pageBreakInside: 'avoid' }}
    >
      <SectionTitle subtitle={subtitle}>{title}</SectionTitle>
      {children}
    </section>
  ),
);
Section.displayName = 'Section';

const MetricTile: React.FC<{
  label: string;
  value: string | number;
  unit?: string;
  score?: number | null;
}> = ({ label, value, unit, score }) => {
  const c = score == null ? TIER_COLORS.neutral : tierFor(score);
  return (
    <div style={{
      backgroundColor: c.bg,
      border: `0.75pt solid ${c.border}`,
      borderRadius: '4pt',
      padding: '8pt 8pt 7pt 8pt',
      display: 'flex',
      flexDirection: 'column',
      gap: '4pt',
      minHeight: '46pt',
    }}>
      <div style={{
        fontSize: '7pt',
        fontWeight: 600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: '#374151',
        lineHeight: 1.2,
      }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '3pt', marginTop: 'auto' }}>
        <span style={{ fontSize: '15pt', fontWeight: 700, color: c.text, lineHeight: 1 }}>
          {value}
        </span>
        {unit && (
          <span style={{ fontSize: '8pt', color: c.text, opacity: 0.75 }}>{unit}</span>
        )}
      </div>
    </div>
  );
};

const Fact: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <div style={{
    border: '0.5pt solid #e5e7eb',
    borderRadius: '3pt',
    padding: '6pt 8pt',
    backgroundColor: '#fafafa',
  }}>
    <div style={{
      fontSize: '6.5pt',
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      color: '#6b7280',
      marginBottom: '3pt',
    }}>{label}</div>
    <div style={{ fontSize: '9pt', fontWeight: 600, color: '#111827', lineHeight: 1.3 }}>
      {value ?? '—'}
    </div>
  </div>
);

const Bar: React.FC<{ value: number; tier: ScoringTier }> = ({ value, tier }) => {
  const c = TIER_COLORS[tier];
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div style={{
      width: '100%',
      height: '4pt',
      backgroundColor: '#f3f4f6',
      borderRadius: '2pt',
      overflow: 'hidden',
      marginTop: '3pt',
    }}>
      <div style={{ width: `${pct}%`, height: '100%', backgroundColor: c.bar }} />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main component                                                     */
/* ------------------------------------------------------------------ */

export const SkinSelfAnalysisReportPrint: React.FC<Props> = ({
  analysis,
  patientName,
  clinicName,
  clinicLogoUrl,
}) => {
  const overall = analysis.overall_health_score ?? null;
  const overallTier = tierFor(overall);

  // KPIs strip
  const kpis: Array<{ label: string; value: string | number; unit?: string; score?: number | null }> = [
    { label: 'Overall', value: overall ?? '—', unit: overall != null ? '/100' : undefined, score: overall },
    { label: 'Hydration', value: analysis.hydration_level ?? '—', unit: '%', score: analysis.hydration_level },
    { label: 'Elasticity', value: analysis.elasticity_score ?? '—', unit: '/100', score: analysis.elasticity_score },
    { label: 'Pigment', value: analysis.pigmentation_score ?? '—', unit: '/100', score: analysis.pigmentation_score },
    {
      label: 'Collagen',
      value: analysis.anti_aging_analysis?.collagen_score ?? '—',
      unit: '/100',
      score: analysis.anti_aging_analysis?.collagen_score,
    },
    {
      label: 'Barrier',
      value: analysis.environmental_impact?.barrier_function ?? '—',
      unit: '/100',
      score: analysis.environmental_impact?.barrier_function,
    },
    {
      label: 'UV sens.',
      value: analysis.environmental_impact?.uv_sensitivity ?? '—',
      unit: '/100',
      score: analysis.environmental_impact?.uv_sensitivity,
    },
    {
      label: 'Bio age',
      value: analysis.anti_aging_analysis?.biological_age ?? '—',
      unit: 'yrs',
    },
  ];

  // Comprehensive scores
  const compTiles = buildComprehensiveTiles(analysis.comprehensive_scores);
  const avgConfidence = getAvgConfidence(analysis.comprehensive_scores);

  // Zones
  const zones = buildZoneTiles(analysis.facial_zone_map);

  // Sun damage (cleaned)
  const { signs: sunSigns, hadPlaceholder: noSunDamage } = normalizeSunDamageSigns(
    analysis.sun_damage_signs,
  );

  // Routine
  const routine = extractRoutines(analysis.care_recommendations);

  // Lifestyle
  const lifestyle = analysis.lifestyle_recommendations;

  // Recommended actives
  const actives = (analysis.recommended_ingredients ?? []).slice(0, 12);

  return (
    <PrintReportLayout
      clinicName={clinicName}
      clinicLogoUrl={clinicLogoUrl}
      patientName={patientName}
      reportDate={analysis.created_at}
      reportType="Skin Health Report"
    >
      {/* ------------------ Executive summary ------------------ */}
      <section style={{ marginTop: '4pt' }} className="page-break-avoid">
        <div style={{
          display: 'flex',
          alignItems: 'stretch',
          gap: '10pt',
          border: `0.75pt solid ${overallTier.border}`,
          backgroundColor: overallTier.bg,
          borderRadius: '5pt',
          padding: '10pt 12pt',
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            minWidth: '64pt',
            borderRight: `0.5pt solid ${overallTier.border}`,
            paddingRight: '10pt',
          }}>
            <div style={{ fontSize: '24pt', fontWeight: 800, color: overallTier.text, lineHeight: 1 }}>
              {overall ?? '—'}
            </div>
            <div style={{ fontSize: '7pt', color: overallTier.text, marginTop: '2pt', fontWeight: 600 }}>
              {overallTier.label.toUpperCase()}
            </div>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '4pt' }}>
            <div style={{ fontSize: '9pt', fontWeight: 700, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Skin health summary
            </div>
            <div style={{ fontSize: '9pt', color: '#374151', lineHeight: 1.45 }}>
              {analysis.skin_type ? (
                <>
                  <strong>{analysis.skin_type.charAt(0).toUpperCase() + analysis.skin_type.slice(1)}</strong> skin type
                  {analysis.sensitivity_level && <> · Sensitivity: <strong>{analysis.sensitivity_level}</strong></>}
                  {analysis.barrier_strength && <> · Barrier: <strong>{analysis.barrier_strength}</strong></>}
                  .
                </>
              ) : 'Personalised analysis based on your latest scan.'}
              {' '}Use this report alongside professional advice for the best outcomes.
            </div>
          </div>
        </div>
      </section>

      {/* ------------------ KPI strip (Metrics at top) ------------------ */}
      <Section title="Key Metrics" subtitle="At-a-glance scores from your latest scan">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6pt' }}>
          {kpis.map((k) => (
            <MetricTile key={k.label} {...k} />
          ))}
        </div>
        {/* Tier legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6pt', marginTop: '10pt' }}>
          {(['excellent', 'good', 'average', 'poor', 'critical'] as ScoringTier[]).map((t) => {
            const c = TIER_COLORS[t];
            return (
              <span key={t} style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4pt',
                fontSize: '7pt',
                color: c.text,
                backgroundColor: c.bg,
                border: `0.5pt solid ${c.border}`,
                padding: '2pt 6pt',
                borderRadius: '8pt',
                fontWeight: 600,
              }}>
                <span style={{ width: '5pt', height: '5pt', borderRadius: '50%', backgroundColor: c.bar }} />
                {c.label}
              </span>
            );
          })}
        </div>
      </Section>

      {/* ------------------ Skin profile facts ------------------ */}
      <Section title="Skin Profile">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6pt' }}>
          <Fact label="Skin type" value={analysis.skin_type} />
          <Fact label="Sensitivity" value={analysis.sensitivity_level} />
          <Fact label="Barrier" value={analysis.barrier_strength} />
          <Fact label="Sebum" value={analysis.sebum_production} />
          <Fact label="Redness" value={analysis.redness_level} />
          <Fact label="Age spots" value={analysis.age_spots} />
          {analysis.skin_tone?.base && (
            <Fact label="Tone (base)" value={analysis.skin_tone.base} />
          )}
          {analysis.skin_tone?.undertone && (
            <Fact label="Undertone" value={analysis.skin_tone.undertone} />
          )}
          {analysis.anti_aging_analysis?.biological_age != null && (
            <Fact label="Biological age" value={`${analysis.anti_aging_analysis.biological_age} yrs`} />
          )}
        </div>
      </Section>

      {/* ------------------ Comprehensive scores ------------------ */}
      {compTiles.length > 0 && (
        <Section
          title="Comprehensive Scores"
          subtitle={`AI confidence: ${avgConfidence}%  ·  ${compTiles.length} indicators evaluated`}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6pt' }}>
            {compTiles.map((t) => {
              const tier = getScoringTier(t.score);
              const c = TIER_COLORS[tier];
              return (
                <div key={t.key} style={{
                  border: '0.5pt solid #e5e7eb',
                  borderLeft: `2pt solid ${c.border}`,
                  borderRadius: '3pt',
                  padding: '6pt 8pt',
                  backgroundColor: '#ffffff',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6pt' }}>
                    <div style={{
                      fontSize: '8.5pt',
                      fontWeight: 700,
                      color: '#111827',
                      textTransform: 'capitalize',
                      flex: 1,
                    }}>
                      {t.label}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4pt' }}>
                      <span style={{
                        fontSize: '11pt',
                        fontWeight: 700,
                        color: c.text,
                        lineHeight: 1,
                      }}>{t.score}</span>
                      <span style={{
                        fontSize: '6.5pt',
                        color: c.text,
                        backgroundColor: c.bg,
                        border: `0.5pt solid ${c.border}`,
                        padding: '1pt 4pt',
                        borderRadius: '6pt',
                        fontWeight: 600,
                      }}>
                        {t.confidence}%
                      </span>
                    </div>
                  </div>
                  <Bar value={t.score} tier={tier} />
                  {t.rationale && (
                    <div style={{
                      marginTop: '5pt',
                      paddingTop: '4pt',
                      borderTop: '0.25pt solid #f3f4f6',
                      fontSize: '7.5pt',
                      color: '#4b5563',
                      lineHeight: 1.4,
                    }}>
                      {t.rationale}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* ------------------ Zones ------------------ */}
      {zones.length > 0 && (
        <Section title="Zone-wise Concerns">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6pt' }}>
            {zones.map((z) => {
              const tier = getScoringTier(100 - z.severity * 10);
              const c = TIER_COLORS[tier];
              return (
                <div key={z.zone} style={{
                  border: `0.5pt solid ${c.border}`,
                  backgroundColor: c.bg,
                  borderRadius: '3pt',
                  padding: '6pt 8pt',
                }}>
                  <div style={{ fontSize: '8pt', fontWeight: 700, color: '#111827', marginBottom: '3pt' }}>
                    {z.zone}
                  </div>
                  <div style={{ fontSize: '7.5pt', color: c.text, fontWeight: 600 }}>
                    {z.topConcern}
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* ------------------ Sun damage ------------------ */}
      <Section title="Sun Damage">
        {sunSigns.length === 0 ? (
          <div style={{
            backgroundColor: TIER_COLORS.excellent.bg,
            border: `0.5pt solid ${TIER_COLORS.excellent.border}`,
            color: TIER_COLORS.excellent.text,
            borderRadius: '3pt',
            padding: '8pt 10pt',
            fontSize: '8.5pt',
            fontWeight: 600,
          }}>
            {noSunDamage ? 'No visible signs of sun damage detected.' : 'No sun damage data available.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5pt' }}>
            {sunSigns.map((s, i) => {
              const tier = getScoringTier(100 - s.severity);
              const c = TIER_COLORS[tier];
              return (
                <div key={i} style={{
                  border: '0.5pt solid #e5e7eb',
                  borderLeft: `2pt solid ${c.border}`,
                  borderRadius: '3pt',
                  padding: '6pt 8pt',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8pt' }}>
                    <div style={{ fontSize: '8pt', color: '#111827', flex: 1, lineHeight: 1.4 }}>
                      {s.description}
                    </div>
                    <span style={{
                      fontSize: '7pt',
                      fontWeight: 700,
                      color: c.text,
                      backgroundColor: c.bg,
                      border: `0.5pt solid ${c.border}`,
                      padding: '1pt 5pt',
                      borderRadius: '6pt',
                      whiteSpace: 'nowrap',
                      alignSelf: 'flex-start',
                    }}>
                      {s.severity}/100
                    </span>
                  </div>
                  <Bar value={s.severity} tier={tier} />
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* ------------------ Recommended actives ------------------ */}
      {actives.length > 0 && (
        <Section title="Recommended Actives">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5pt' }}>
            {actives.map((a) => (
              <span key={a} style={{
                fontSize: '8pt',
                fontWeight: 600,
                color: '#065f46',
                backgroundColor: '#ecfdf5',
                border: '0.5pt solid #10b981',
                padding: '3pt 8pt',
                borderRadius: '10pt',
              }}>
                {a}
              </span>
            ))}
          </div>
        </Section>
      )}

      {/* ------------------ Routine ------------------ */}
      <Section title="Daily Routine">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6pt' }}>
          {[
            { title: 'Morning', items: routine.morning, color: '#f59e0b', bg: '#fffbeb' },
            { title: 'Evening', items: routine.evening, color: '#6366f1', bg: '#eef2ff' },
            { title: 'Weekly',  items: routine.weekly,  color: '#10b981', bg: '#ecfdf5' },
          ].map((b) => (
            <div key={b.title} style={{
              border: `0.5pt solid ${b.color}`,
              backgroundColor: b.bg,
              borderRadius: '3pt',
              padding: '7pt 8pt',
            }}>
              <div style={{
                fontSize: '8pt',
                fontWeight: 700,
                color: '#111827',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: '5pt',
                paddingBottom: '3pt',
                borderBottom: `0.5pt solid ${b.color}`,
              }}>
                {b.title}
              </div>
              <ul style={{ margin: 0, paddingLeft: '12pt', display: 'flex', flexDirection: 'column', gap: '3pt' }}>
                {b.items.map((it, i) => (
                  <li key={i} style={{ fontSize: '7.5pt', color: '#374151', lineHeight: 1.4 }}>
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* ------------------ Lifestyle ------------------ */}
      {lifestyle && (
        <Section title="Lifestyle Recommendations">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6pt' }}>
            {([
              ['Diet', lifestyle.diet],
              ['Sleep', lifestyle.sleep],
              ['Hydration', lifestyle.hydration],
              ['Stress', lifestyle.stress_management],
              ['Exercise', lifestyle.exercise],
            ] as Array<[string, string[] | undefined]>)
              .filter(([, items]) => items && items.length > 0)
              .map(([label, items]) => (
                <div key={label} style={{
                  border: '0.5pt solid #e5e7eb',
                  borderRadius: '3pt',
                  padding: '6pt 8pt',
                  backgroundColor: '#fafafa',
                }}>
                  <div style={{
                    fontSize: '7pt',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#374151',
                    marginBottom: '4pt',
                  }}>{label}</div>
                  <ul style={{ margin: 0, paddingLeft: '11pt', display: 'flex', flexDirection: 'column', gap: '2pt' }}>
                    {items!.slice(0, 4).map((it, i) => (
                      <li key={i} style={{ fontSize: '7.5pt', color: '#4b5563', lineHeight: 1.4 }}>
                        {it}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </Section>
      )}
    </PrintReportLayout>
  );
};

export default SkinSelfAnalysisReportPrint;
