/** NPS uses original 0–10 responses, never converted five-star ratings. */
export function summarizeNps(scores: (number | null | undefined)[]) {
  const valid = scores.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 10);
  const promoters = valid.filter(n => n >= 9).length;
  const detractors = valid.filter(n => n <= 6).length;
  const passives = valid.length - promoters - detractors;
  return { nps: valid.length ? Math.round(100 * (promoters - detractors) / valid.length) : 0, promoters, detractors, passives, npsCount: valid.length };
}