export const AUTO_ADJUST_CARD_HEIGHT = 85;

export function savedAutoAdjustPreference(value: unknown): boolean {
  return typeof value === 'boolean' ? value : true;
}

/** Shared time axis: expand every intersected row enough for even a five-minute visit. */
export function adjustedSlotHeights(
  slotStarts: number[], interval: number, baseHeight: number, autoAdjust: boolean,
  visits: Array<{ start: number; duration: number }>, isBreak: (start: number) => boolean,
): number[] {
  return slotStarts.map(start => {
    const intersecting = autoAdjust ? visits.filter(visit => visit.start < start + interval && visit.start + Math.max(visit.duration, 1) > start) : [];
    // Preserve compact breaks unless a saved appointment actually occupies them.
    const base = isBreak(start) ? 12 : baseHeight;
    return intersecting.reduce((height, visit) => Math.max(height, Math.ceil(AUTO_ADJUST_CARD_HEIGHT * interval / Math.max(visit.duration, 1))), base);
  });
}