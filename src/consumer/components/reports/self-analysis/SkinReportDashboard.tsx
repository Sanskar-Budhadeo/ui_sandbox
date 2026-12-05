import React from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { SkinAnalysis, IngredientExplanation } from '@/types/skin-analysis';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  buildComprehensiveTiles,
  buildZoneTiles,
  extractRoutines,
  getAvgConfidence,
  getScoreClasses,
  getScoringTier,
  normalizeSunDamageSigns,
  tierClasses,
  tierMeta,
  TIER_ORDER,
  KPI_DESCRIPTIONS,
} from './skin-helpers';

interface Props {
  analysis: SkinAnalysis;
  imageUrl?: string | null;
}

const cardCls = 'rounded-lg bg-card border border-border';
const labelCls = 'text-[10px] uppercase tracking-wider text-muted-foreground font-medium';
const sectionTitleCls = 'text-[11px] font-semibold uppercase tracking-wider text-foreground';

/** Shared 5-tier color legend used under the comprehensive scores header. */
const ScoreLegend: React.FC = () => (
  <div className="flex flex-wrap items-center gap-1.5">
    {TIER_ORDER.map((tier) => (
      <span
        key={tier}
        className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full ${tierClasses[tier].bg} ring-1 ${tierClasses[tier].ring}`}
      >
        <span className={`inline-block w-1.5 h-1.5 rounded-full ${tierClasses[tier].bar}`} />
        <span className={`font-semibold ${tierClasses[tier].text}`}>{tierMeta[tier].label}</span>
        <span className="text-muted-foreground">{tierMeta[tier].range}</span>
      </span>
    ))}
  </div>
);

/** Compact tier-scale block reused inside info popovers. */
const TierScale: React.FC = () => (
  <div className="space-y-0.5">
    {TIER_ORDER.map((tier) => (
      <div key={tier} className="flex items-center gap-1.5 text-[10px]">
        <span className={`inline-block w-1.5 h-1.5 rounded-full ${tierClasses[tier].bar}`} />
        <span className={`font-semibold ${tierClasses[tier].text} w-14`}>{tierMeta[tier].label}</span>
        <span className="text-muted-foreground">{tierMeta[tier].range}</span>
      </div>
    ))}
  </div>
);

interface KpiTileProps {
  label: string;
  value: React.ReactNode;
  score?: number | null;
  unit?: string;
  description?: string;
}
const KpiTile: React.FC<KpiTileProps> = ({ label, value, score, unit, description }) => {
  const tier = getScoringTier(score ?? null);
  const tc = tierClasses[tier];
  const colorCls = tier === 'neutral' ? 'text-foreground' : tc.text;
  const helpText = description ?? KPI_DESCRIPTIONS[label];
  const bgCls = tier === 'neutral' ? 'bg-card' : tc.bg;
  return (
    <div className={`relative overflow-hidden rounded-lg border border-border ${bgCls} p-2.5 pt-3`}>
      {/* Top tier accent rail */}
      <span className={`absolute top-0 left-0 right-0 h-[3px] ${tc.bar}`} aria-hidden />
      <div className="flex items-start justify-between gap-1">
        <p className={labelCls}>{label}</p>
        {helpText && (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`About ${label}`}
                className="text-muted-foreground hover:text-foreground transition-colors -mt-0.5 -mr-0.5"
              >
                <Info className="h-3 w-3" />
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-60 p-3 space-y-2">
              <div>
                <p className="text-[11px] font-semibold">{label}</p>
                {typeof score === 'number' && (
                  <p className={`text-[10px] font-semibold ${colorCls}`}>
                    {score}/100 · {tierMeta[tier].label}
                  </p>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground leading-relaxed">{helpText}</p>
              <div className="pt-1 border-t border-border">
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1">Tier scale</p>
                <TierScale />
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
      <p className={`text-lg font-bold leading-tight mt-0.5 ${colorCls}`}>
        {value}
        {unit && <span className="text-[10px] font-normal text-muted-foreground ml-0.5">{unit}</span>}
      </p>
      {tier !== 'neutral' && (
        <span
          className={`inline-block mt-1 px-1.5 py-[1px] rounded-full text-[8px] font-bold uppercase tracking-wider text-white ${tc.bar}`}
        >
          {tierMeta[tier].label}
        </span>
      )}
    </div>
  );
};

/** Tiny key/value tile used by the Skin profile row. */
const FactTile: React.FC<{ label: string; value?: string | number | null }> = ({ label, value }) => {
  const v = value === undefined || value === null || value === '' ? '—' : String(value);
  return (
    <div className={`${cardCls} p-2`}>
      <p className={labelCls}>{label}</p>
      <p className="text-[12px] font-semibold text-foreground capitalize leading-tight mt-0.5 truncate" title={v}>
        {v}
      </p>
    </div>
  );
};


export const SkinReportDashboard: React.FC<Props> = ({ analysis }) => {
  const tiles = buildComprehensiveTiles(analysis.comprehensive_scores);
  const zones = buildZoneTiles(analysis.facial_zone_map);
  const concerns = [...(analysis.skin_concerns ?? [])]
    .filter((c) => c?.concern)
    .sort((a, b) => (b.severity ?? 0) - (a.severity ?? 0));
  const ingredients = analysis.recommended_ingredients ?? [];
  const ingredientExplanations = analysis.ingredient_explanations ?? [];
  const explanationByName = new Map<string, IngredientExplanation>(
    ingredientExplanations.map((e) => [e.ingredient.toLowerCase(), e]),
  );
  const routines = extractRoutines(analysis.care_recommendations);
  const avgConfidence = getAvgConfidence(analysis.comprehensive_scores);

  const env = analysis.environmental_impact;
  const aging = analysis.anti_aging_analysis;
  const lifestyle = analysis.lifestyle_recommendations;
  
  const { signs: sunSigns, hadPlaceholder: sunHadPlaceholder } = normalizeSunDamageSigns(
    analysis.sun_damage_signs,
  );

  // Skin profile facts
  const tone = analysis.skin_tone;
  const texture = analysis.skin_texture;
  const pores = analysis.pore_analysis;
  const moisture = analysis.moisture_levels;

  const wrinkleNotes = analysis.wrinkle_analysis?.trim();
  const acneNotes = analysis.acne_assessment?.trim();
  const hasNotes = Boolean(wrinkleNotes || acneNotes);

  return (
    <TooltipProvider delayDuration={150}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="max-w-6xl mx-auto px-5 py-3 grid grid-cols-12 gap-2.5 text-foreground"
      >
        {/* Row 1 — KPI strip */}
        <div className="col-span-12 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          <KpiTile label="Overall" value={analysis.overall_health_score ?? '—'} score={analysis.overall_health_score} />
          <KpiTile label="Hydration" value={analysis.hydration_level ?? '—'} score={analysis.hydration_level} unit="%" />
          <KpiTile label="Elasticity" value={analysis.elasticity_score ?? '—'} score={analysis.elasticity_score} />
          <KpiTile label="Pigment" value={analysis.pigmentation_score ?? '—'} score={analysis.pigmentation_score} />
          <KpiTile
            label="Collagen"
            value={aging?.collagen_score ?? '—'}
            score={aging?.collagen_score}
          />
          <KpiTile label="Barrier" value={analysis.barrier_strength ?? '—'} />
          <KpiTile
            label="UV sens."
            value={env?.uv_sensitivity ?? '—'}
            score={env?.uv_sensitivity ? 100 - env.uv_sensitivity : undefined}
          />
          <KpiTile label="Bio age" value={aging?.biological_age ?? '—'} unit="yrs" />
        </div>

        {/* Row 2a — Comprehensive scores (moved up, directly under KPI strip) */}
        {tiles.length > 0 && (
          <div className={`${cardCls} col-span-12 lg:col-span-7 p-3`}>
            <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
              <div>
                <h3 className={sectionTitleCls}>Comprehensive scores</h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">0–100 scale · higher is better</p>
              </div>
              <span className="text-[10px] text-muted-foreground">
                {tiles.length} metrics{avgConfidence ? ` · confidence ${avgConfidence}%` : ''}
              </span>
            </div>
            {/* Color legend */}
            <div className="mb-2.5">
              <ScoreLegend />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {tiles.map((t) => {
                const c = getScoreClasses(t.score);
                const tier = getScoringTier(t.score);
                return (
                  <Popover key={t.key}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`relative overflow-hidden rounded-md ${c.bg} ring-1 ${c.ring} p-2 pt-2.5 text-left cursor-pointer hover:ring-2 transition-all w-full`}
                      >
                        {/* Top tier accent rail */}
                        <span className={`absolute top-0 left-0 right-0 h-[3px] ${c.bar}`} aria-hidden />
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-[10px] text-muted-foreground capitalize font-medium leading-tight">
                            {t.label}
                          </p>
                          <Info className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <p className={`text-base font-bold ${c.text} leading-none`}>
                            {t.score}
                            <span className="text-[9px] font-normal text-muted-foreground">/100</span>
                          </p>
                          {tier !== 'neutral' && (
                            <span className={`px-1.5 py-[1px] rounded-full text-[8px] font-bold uppercase tracking-wider text-white ${c.bar}`}>
                              {tierMeta[tier].label}
                            </span>
                          )}
                        </div>
                        {t.rationale && (
                          <p className="text-[10px] text-muted-foreground leading-snug mt-1 line-clamp-2">
                            {t.rationale}
                          </p>
                        )}
                        <p className="text-[9px] text-muted-foreground mt-1">
                          confidence <span className="text-foreground font-semibold">{t.confidence}%</span>
                        </p>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent side="top" className="w-64 p-3 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <p className="text-[12px] font-semibold capitalize">{t.label}</p>
                        <p className={`text-[11px] font-bold ${c.text}`}>
                          {t.score}/100 · {tierMeta[tier].label}
                        </p>
                      </div>
                      {t.rationale && (
                        <p className="text-[10px] text-muted-foreground leading-relaxed">{t.rationale}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground">
                        AI confidence: <span className="text-foreground font-semibold">{t.confidence}%</span>
                      </p>
                      <div className="pt-1 border-t border-border">
                        <p className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1">Tier scale</p>
                        <TierScale />
                      </div>
                    </PopoverContent>
                  </Popover>
                );
              })}
            </div>
          </div>
        )}

        {/* Row 2b — Concerns by zone */}
        {zones.length > 0 && (
          <div className={`${cardCls} col-span-12 lg:col-span-5 p-3`}>
            <h3 className={`${sectionTitleCls} mb-2`}>Concerns by zone</h3>
            <div className="grid grid-cols-2 gap-2">
              {zones.map((z) => {
                const tier = getScoringTier(100 - z.severity);
                const c = getScoreClasses(100 - z.severity);
                const bgCls = tier === 'neutral' ? 'bg-muted/50' : c.bg;
                return (
                  <div key={z.zone} className={`relative overflow-hidden rounded-md ${bgCls} p-2 pt-2.5 ring-1 ${tier === 'neutral' ? 'ring-border' : c.ring}`}>
                    <span className={`absolute top-0 left-0 right-0 h-[3px] ${c.bar}`} aria-hidden />
                    <p className="text-[10px] text-muted-foreground">{z.zone}</p>
                    <p className={`text-[11px] font-semibold mt-0.5 capitalize ${tier === 'neutral' ? 'text-foreground' : c.text}`}>
                      {z.topConcern}
                      {z.severity > 0 && <span className="ml-1 text-muted-foreground font-normal">· {z.severity}</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Row 3 — Skin profile facts (moved below scores) */}
        <div className="col-span-12">
          <div className="flex items-center justify-between mb-1.5">
            <h3 className={sectionTitleCls}>Skin profile</h3>
            <span className="text-[10px] text-muted-foreground">From AI assessment</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            <FactTile label="Skin type" value={analysis.skin_type} />
            <FactTile label="Sensitivity" value={analysis.sensitivity_level} />
            <FactTile label="Sebum" value={analysis.sebum_production} />
            <FactTile label="Redness" value={analysis.redness_level} />
            <FactTile label="Age spots" value={analysis.age_spots} />
            <FactTile label="Tone · base" value={tone?.base} />
            <FactTile label="Tone · undertone" value={tone?.undertone} />
            <FactTile label="Tone · evenness" value={tone?.evenness} />
            <FactTile label="Texture · smoothness" value={texture?.smoothness} />
            <FactTile label="Texture · roughness" value={texture?.roughness} />
            <FactTile label="Texture · firmness" value={texture?.firmness} />
            <FactTile label="Pores · size" value={pores?.size} />
            <FactTile label="Pores · congestion" value={pores?.congestion} />
            <FactTile label="Moisture · forehead" value={moisture?.forehead} />
            <FactTile label="Moisture · cheeks" value={moisture?.cheeks} />
            <FactTile label="Moisture · chin" value={moisture?.chin} />
            <FactTile label="Moisture · overall" value={moisture?.overall} />
            <FactTile label="Pore distribution" value={pores?.distribution} />
          </div>
        </div>

        {/* Row 3b — Long-form notes (wrinkle + acne) */}
        {hasNotes && (
          <div className="col-span-12 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {wrinkleNotes && (
              <div className={`${cardCls} p-3`}>
                <p className={`${labelCls} mb-1`}>Wrinkle analysis</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{wrinkleNotes}</p>
              </div>
            )}
            {acneNotes && (
              <div className={`${cardCls} p-3`}>
                <p className={`${labelCls} mb-1`}>Acne assessment</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{acneNotes}</p>
              </div>
            )}
          </div>
        )}

        {/* Row 2c — Sun damage signs */}
        {(sunSigns.length > 0 || sunHadPlaceholder) && (
          <div className={`${cardCls} col-span-12 p-3`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitleCls}>Sun damage signs</h3>
              <span className="text-[10px] text-muted-foreground">
                {sunSigns.length === 0
                  ? 'No signs detected'
                  : `${sunSigns.length} sign${sunSigns.length === 1 ? '' : 's'} detected`}
              </span>
            </div>
            {sunSigns.length === 0 ? (
              <div className="inline-flex items-center gap-2 rounded-md bg-scoring-excellent/10 ring-1 ring-scoring-excellent/30 px-2.5 py-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-scoring-excellent" />
                <span className="text-[11px] text-scoring-excellent font-semibold">
                  No visible sun damage
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {sunSigns.map((s, i) => {
                  const c = getScoreClasses(100 - (s.severity ?? 0));
                  return (
                    <div key={i} className="flex items-center gap-2 rounded-md bg-muted/50 p-2 ring-1 ring-border">
                      <span className="flex-1 text-[11px] leading-snug">{s.description}</span>
                      <div className="w-16 h-1 bg-muted rounded-full overflow-hidden shrink-0">
                        <div className={`h-full ${c.bar}`} style={{ width: `${Math.min(100, s.severity ?? 0)}%` }} />
                      </div>
                      <span className={`text-[10px] font-semibold w-6 text-right ${c.text}`}>{s.severity ?? 0}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Row 3a — Recommended actives (with optional explanations on click) */}
        {ingredients.length > 0 && (
          <div className={`${cardCls} col-span-12 lg:col-span-7 p-3`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitleCls}>Recommended actives</h3>
              <span className="text-[10px] text-muted-foreground">
                {ingredients.length} ingredients
                {ingredientExplanations.length > 0 && ` · tap for details`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {ingredients.map((ing, i) => {
                const explanation = explanationByName.get(ing.toLowerCase());
                const chip = (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full bg-muted text-foreground ring-1 ring-border ${
                      explanation ? 'cursor-pointer hover:bg-muted-foreground/10' : ''
                    }`}
                  >
                    {ing}
                    {explanation && <span className="ml-1 text-muted-foreground">·</span>}
                  </span>
                );
                if (!explanation) {
                  return (
                    <span key={`${ing}-${i}`}>
                      {chip}
                    </span>
                  );
                }
                return (
                  <Popover key={`${ing}-${i}`}>
                    <PopoverTrigger asChild>
                      <button type="button">{chip}</button>
                    </PopoverTrigger>
                    <PopoverContent side="top" className="w-64 p-3">
                      <p className="text-xs font-semibold capitalize mb-1">{explanation.ingredient}</p>
                      {explanation.mechanism && (
                        <p className="text-[11px] text-muted-foreground leading-snug mb-1.5">
                          {explanation.mechanism}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                        {explanation.timeline && (
                          <span className="px-1.5 py-0.5 rounded bg-muted">⏱ {explanation.timeline}</span>
                        )}
                        {typeof explanation.efficacy === 'number' && (
                          <span className="px-1.5 py-0.5 rounded bg-muted">★ {explanation.efficacy}% efficacy</span>
                        )}
                        {explanation.application_time && (
                          <span className="px-1.5 py-0.5 rounded bg-muted capitalize">
                            {explanation.application_time}
                          </span>
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                );
              })}
            </div>
          </div>
        )}

        {/* Row 3b — Top concerns ranked */}
        {concerns.length > 0 && (
          <div className={`${cardCls} col-span-12 lg:col-span-5 p-3`}>
            <h3 className={`${sectionTitleCls} mb-2`}>Top concerns</h3>
            <div className="space-y-1.5">
              {concerns.slice(0, 6).map((c) => {
                const cls = getScoreClasses(100 - (c.severity ?? 0));
                return (
                  <div key={c.concern} className="flex items-center gap-2">
                    <span className="flex-1 text-[11px] truncate">{c.concern}</span>
                    <div className="w-24 h-1 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full ${cls.bar}`} style={{ width: `${Math.min(100, c.severity ?? 0)}%` }} />
                    </div>
                    <span className={`text-[10px] font-semibold w-6 text-right ${cls.text}`}>{c.severity ?? 0}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Row 4 — Care plan strip */}
        <div className="col-span-12 grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <RoutineCard title="Morning" items={routines.morning.slice(0, 4)} tone="amber" />
          <RoutineCard title="Evening" items={routines.evening.slice(0, 4)} tone="indigo" />
          <RoutineCard title="Weekly" items={routines.weekly.slice(0, 3)} tone="rose" />
        </div>

        {/* Row 5 — Anti-aging insights (if data) */}
        {aging && (
          <div className={`${cardCls} col-span-12 lg:col-span-7 p-3`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitleCls}>Anti-aging</h3>
              <span className="text-[10px] text-muted-foreground">
                Skin age {aging.biological_age ?? '—'} yrs
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <MiniStat label="Collagen" value={aging.collagen_score} />
              {aging.firmness_map &&
                Object.entries(aging.firmness_map)
                  .slice(0, 3)
                  .map(([zone, val]) => (
                    <MiniStat key={zone} label={zone.replace('_', ' ')} value={val as number} />
                  ))}
            </div>
            {Array.isArray(aging.aging_factors) && aging.aging_factors.length > 0 && (
              <div className="mt-3">
                <p className={`${labelCls} mb-1`}>Top aging factors</p>
                <div className="flex flex-wrap gap-1">
                  {(aging.aging_factors as any[]).slice(0, 5).map((f, i) => {
                    const text = typeof f === 'string' ? f : f?.factor ?? '';
                    if (!text) return null;
                    return (
                      <span
                        key={`${text}-${i}`}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-foreground ring-1 ring-border"
                      >
                        {text}
                        {typeof f === 'object' && typeof f?.impact === 'number' && (
                          <span className="ml-1 text-muted-foreground">· {f.impact}</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Row 5b — Environmental risk (if data) */}
        {env && (
          <div className={`${cardCls} col-span-12 lg:col-span-5 p-3`}>
            <h3 className={`${sectionTitleCls} mb-2`}>Environmental risk</h3>
            <div className="grid grid-cols-2 gap-2">
              <MiniStat label="UV sensitivity" value={env.uv_sensitivity} invert />
              <MiniStat label="Pollution" value={env.pollution_sensitivity} invert />
              <MiniStat label="Barrier" value={env.barrier_function} />
            </div>
            {env.climate_recommendations && env.climate_recommendations.length > 0 && (
              <ul className="mt-3 space-y-1">
                {env.climate_recommendations.slice(0, 3).map((r, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground leading-snug pl-3 relative">
                    <span className="absolute left-0 top-2 w-1 h-1 rounded-full bg-muted-foreground/60" />
                    {r}
                  </li>
                ))}
              </ul>
            )}
            {Array.isArray(env.damage_markers) && env.damage_markers.length > 0 && (
              <div className="mt-2.5">
                <p className={`${labelCls} mb-1`}>Damage markers</p>
                <div className="flex flex-wrap gap-1">
                  {env.damage_markers.slice(0, 6).map((m, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground ring-1 ring-border"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Row 6 — Lifestyle (compact) */}
        {lifestyle && (
          <div className={`${cardCls} col-span-12 p-3`}>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className={sectionTitleCls}>Lifestyle</h3>
              <span className="text-[10px] text-muted-foreground">Quick guidance</span>
            </div>
            <ul className="space-y-1">
              {(['diet', 'exercise', 'sleep', 'hydration', 'stress_management'] as const).map((key) => {
                const raw = (lifestyle as any)?.[key];
                const text =
                  typeof raw === 'string'
                    ? raw
                    : Array.isArray(raw) && raw.length
                      ? raw.slice(0, 2).join(', ')
                      : null;
                if (!text) return null;
                return (
                  <li key={key} className="flex items-baseline gap-2 text-[11px] leading-snug">
                    <span className={`${labelCls} capitalize w-16 shrink-0`}>
                      {key.replace('_', ' ')}
                    </span>
                    <span className="text-foreground">{text}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </motion.div>
    </TooltipProvider>
  );
};

const RoutineCard: React.FC<{ title: string; items: string[]; tone: 'amber' | 'indigo' | 'rose' }> = ({
  title,
  items,
  tone,
}) => {
  const toneCls: Record<string, string> = {
    amber: 'bg-scoring-average/10 ring-scoring-average/30 text-scoring-average',
    indigo: 'bg-category-cosmetic-light ring-category-cosmetic/30 text-category-cosmetic',
    rose: 'bg-scoring-poor/10 ring-scoring-poor/30 text-scoring-poor',
  };
  return (
    <div className={`rounded-lg ring-1 p-2.5 ${toneCls[tone]}`}>
      <p className="text-[10px] uppercase tracking-wider font-semibold">{title}</p>
      <ol className="mt-1 space-y-0.5">
        {items.map((it, i) => (
          <li key={i} className="text-[11px] text-foreground leading-snug">
            {i + 1}. {it}
          </li>
        ))}
      </ol>
    </div>
  );
};

const MiniStat: React.FC<{ label: string; value?: number | null; invert?: boolean }> = ({
  label,
  value,
  invert,
}) => {
  const score = invert && typeof value === 'number' ? 100 - value : value;
  const tier = getScoringTier(score ?? null);
  const c = tierClasses[tier];
  const hasValue = value !== null && value !== undefined;
  const bgCls = !hasValue || tier === 'neutral' ? 'bg-muted/50' : c.bg;
  const ringCls = !hasValue || tier === 'neutral' ? 'ring-border' : c.ring;
  return (
    <div className={`relative overflow-hidden rounded-md ${bgCls} p-2 pt-2.5 ring-1 ${ringCls}`}>
      <span className={`absolute top-0 left-0 right-0 h-[3px] ${c.bar}`} aria-hidden />
      <p className={`${labelCls} capitalize`}>{label}</p>
      <p className={`text-base font-bold mt-0.5 ${!hasValue ? 'text-muted-foreground' : c.text}`}>
        {value ?? '—'}
      </p>
    </div>
  );
};
