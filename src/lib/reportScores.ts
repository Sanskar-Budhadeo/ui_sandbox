/** Exclude missing/non-finite values and avoid numeric string concatenation. */
export function averageReportScore(values: unknown[]): number {
  const scores = values.flatMap(value => {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') return [];
    const number = Number(value);
    return Number.isFinite(number) ? [Math.min(100, Math.max(0, number))] : [];
  });
  return scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
}