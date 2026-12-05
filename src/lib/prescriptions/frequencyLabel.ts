const STANDARD_FREQ_LABELS: Record<string, string> = {
  '1-0-0': 'Morning',
  '0-1-0': 'Afternoon',
  '0-0-1': 'Night',
  '1-0-1': 'Morning & Night',
  '1-1-0': 'Morning & Afternoon',
  '0-1-1': 'Afternoon & Night',
  '1-1-1': 'Three times a day',
  '1-1-1-1': 'Four times a day',
  od: 'Once daily',
  bd: 'Twice daily',
  bid: 'Twice daily',
  tds: 'Three times a day',
  tid: 'Three times a day',
  qid: 'Four times a day',
  hs: 'At bedtime (Night)',
  sos: 'When needed',
  'alternate days': 'Every other day (take 1 day, skip next day)',
  'alternate day': 'Every other day (take 1 day, skip next day)',
  qod: 'Every other day (take 1 day, skip next day)',
  'night (alternate days)': 'Night · every other day (take 1 day, skip next day)',
  'morning (alternate days)': 'Morning · every other day (take 1 day, skip next day)',
};

/**
 * Resolves the accurate human-readable frequency label for a medication frequency code.
 * Prevents stale stored `frequency_label` values (e.g. "Night" on "1-0-1", or "Day and Night" on "Night").
 */
export function resolveFrequencyLabel(
  frequency?: string | null,
  storedLabel?: string | null,
  clinicOptions?: { value: string; label: string }[],
): string {
  const freq = (frequency || '').trim();
  if (!freq) return '';
  const lower = freq.toLowerCase();

  if (clinicOptions?.length) {
    const match = clinicOptions.find((o) => o.value.trim().toLowerCase() === lower);
    if (match) {
      const lbl = (match.label || '').trim();
      return lbl.toLowerCase() === lower ? '' : lbl;
    }
  }

  if (STANDARD_FREQ_LABELS[lower]) {
    return STANDARD_FREQ_LABELS[lower];
  }

  // Handle custom 3-part M-A-N patterns like 2-0-1
  const threePart = lower.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  if (threePart) {
    const slots: string[] = [];
    if (Number(threePart[1]) > 0) slots.push('Morning');
    if (Number(threePart[2]) > 0) slots.push('Afternoon');
    if (Number(threePart[3]) > 0) slots.push('Night');
    return slots.join(' & ');
  }

  // Handle custom 4-part M-A-E-N patterns
  const fourPart = lower.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  if (fourPart) {
    const slots: string[] = [];
    if (Number(fourPart[1]) > 0) slots.push('Morning');
    if (Number(fourPart[2]) > 0) slots.push('Afternoon');
    if (Number(fourPart[3]) > 0) slots.push('Evening');
    if (Number(fourPart[4]) > 0) slots.push('Night');
    return slots.join(' & ');
  }

  // If `frequency` is already a descriptive word/phrase (e.g. "Night", "Alternate days"),
  // never fall back to a stale mismatched `storedLabel` like "Day and Night".
  const stored = (storedLabel || '').trim();
  if (stored && stored.toLowerCase() === lower) return '';
  return '';
}
