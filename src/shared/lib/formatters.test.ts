import { describe, expect, it } from 'vitest';
import { formatRoundedINR } from './formatters';

describe('whole-rupee summary compatibility', () => {
  it('preserves Indian grouping and existing whole-rupee rounding', () => {
    expect(formatRoundedINR(125000.49)).toBe('₹1,25,000');
    expect(formatRoundedINR(125000.5)).toBe('₹1,25,001');
  });
  it('preserves null and invalid amount fallbacks', () => {
    expect(formatRoundedINR(null)).toBe('₹0');
    expect(formatRoundedINR(Number.NaN)).toBe('₹0');
  });
});