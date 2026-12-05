/**
 * Parses user-typed time strings (e.g. "12:45", "2:30 PM", "14:30", "9:05am", "1430")
 * into 24-hour "HH:mm" format. Returns null for incomplete or invalid strings.
 */
export function parseManualTime(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;

  const ampmMatch = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = ampmMatch[2] !== undefined ? Number(ampmMatch[2]) : 0;
    const period = ampmMatch[3];
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    if (period === 'am') {
      if (h === 12) h = 0;
    } else if (period === 'pm') {
      if (h !== 12) h += 12;
    }
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const hhmmMatch = s.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmmMatch) {
    const h = Number(hhmmMatch[1]);
    const m = Number(hhmmMatch[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const compactMatch = s.match(/^(\d{4})$/);
  if (compactMatch) {
    const h = Number(compactMatch[1].slice(0, 2));
    const m = Number(compactMatch[1].slice(2, 4));
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  return null;
}
