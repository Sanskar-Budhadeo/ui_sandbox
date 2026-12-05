/** Age comparisons must never treat missing/zero model ages as a real age. */
export function facialAgeComparison(modelAge: unknown, biologicalAge: unknown, patientAge?: number | null) {
  const actual = Number(patientAge ?? modelAge);
  const biological = Number(biologicalAge);
  const chronologicalAge = Number.isFinite(actual) && actual > 0 ? actual : null;
  const skinAge = Number.isFinite(biological) && biological > 0 ? biological : null;
  return { chronologicalAge, skinAge, difference: chronologicalAge !== null && skinAge !== null ? skinAge - chronologicalAge : null };
}

export function scarSeverity(score: number) {
  const value = Math.max(0, Math.min(10, score));
  if (value <= 1.5) return { label: 'Minimal', color: 'bg-scoring-excellent' };
  if (value <= 3) return { label: 'Mild', color: 'bg-scoring-good' };
  if (value <= 5) return { label: 'Moderate', color: 'bg-scoring-average' };
  if (value < 8) return { label: 'Severe', color: 'bg-scoring-poor' };
  return { label: 'Critical', color: 'bg-scoring-critical' };
}

/** Category health scores follow the clinical schema's 0–10 health scale. */
export function facialSummaryMetrics(scoring: Record<string, any>) {
  const average = (group: any): number => {
    const scores = Object.values(group || {}).flatMap((entry: any) => {
      const raw = typeof entry === 'number' ? entry : entry?.score;
      if (raw === null || raw === undefined || !Number.isFinite(Number(raw))) return [];
      const score = Number(raw);
      return [Math.max(0, Math.min(100, score <= 10 ? score * 10 : score))];
    });
    return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : NaN;
  };
  return {
    acne: average(scoring.acne_classification || scoring.acne),
    pigmentation: average(scoring.pigmentation || scoring.pigmentation_analysis),
    texture: average(scoring.texture_surface || scoring.texture || scoring.pores_texture),
    hydration: average(scoring.hydration_barrier || scoring.hydration || scoring.moisture_barrier),
    aging: average(scoring.aging_elasticity || scoring.aging),
    redness: average(scoring.sebum_inflammation || scoring.inflammation || scoring.redness),
  };
}