import { describe, expect, it } from 'vitest';
import { noShowDateRange } from '@/lib/reports/noShowReport';

describe('KAN-206 report range in clinic time', () => {
  it('includes all of November IST without clipping the last evening', () => {
    expect(noShowDateRange('2026-11-01', '2026-11-30')).toEqual({ from: '2026-10-31T18:30:00.000Z', until: '2026-11-30T18:30:00.000Z' });
  });
  it('includes the whole selected day', () => {
    const range = noShowDateRange('2026-11-21', '2026-11-21');
    expect(new Date(range.until).getTime() - new Date(range.from).getTime()).toBe(86400000);
  });
  it('rejects reversed dates', () => {
    expect(() => noShowDateRange('2026-11-30', '2026-11-01')).toThrow();
  });
});