export type CarePhase = 'pre' | 'post';

export function careStepLabel(phase: CarePhase, days: number): string {
  if (phase === 'pre') return days === 0 ? 'Visit day (2 hours before)' : `${days} day${days === 1 ? '' : 's'} before`;
  return days === 0 ? 'Same day (2 hours after)' : `Day ${days} after`;
}

/** Pre steps first (furthest before visit first), then post steps by day. */
export function sortCareSteps<T extends { phase: CarePhase; offset_days: number }>(steps: T[]): T[] {
  return [...steps].sort((a, b) => (a.phase === b.phase ? (a.phase === 'pre' ? b.offset_days - a.offset_days : a.offset_days - b.offset_days) : a.phase === 'pre' ? -1 : 1));
}
