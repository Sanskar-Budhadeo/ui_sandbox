import { describe, expect, it } from 'vitest';
import {
  validateNonNegativeAmounts,
  clampDiscountPercent,
  clampNonNegativeNumber,
} from '@/lib/pricing/nonNegativePricing';

describe('nonNegativePricing', () => {
  it('rejects negative prices and costs', () => {
    expect(
      validateNonNegativeAmounts([
        { label: 'MRP', value: 10 },
        { label: 'Selling Price', value: -10 },
      ])
    ).toBe('Selling Price cannot be negative');

    expect(
      validateNonNegativeAmounts([
        { label: 'Purchase Price', value: '-5.50' },
      ])
    ).toBe('Purchase Price cannot be negative');
  });

  it('rejects percentage discounts above 100%', () => {
    expect(
      validateNonNegativeAmounts([
        { label: 'Discount', value: 200, maxPercent: true },
      ])
    ).toBe('Discount cannot exceed 100%');
  });

  it('allows zero, positive, and empty optional fields', () => {
    expect(
      validateNonNegativeAmounts([
        { label: 'MRP', value: 0 },
        { label: 'Selling Price', value: 100 },
        { label: 'Landed Cost', value: '' },
        { label: 'Purchase Price', value: null },
        { label: 'Discount', value: 25, maxPercent: true },
      ])
    ).toBeNull();
  });

  it('clamps discount percentages to [0, 100] and numbers to >= 0', () => {
    expect(clampDiscountPercent('200')).toBe(100);
    expect(clampDiscountPercent('-15')).toBe(0);
    expect(clampDiscountPercent('25.5')).toBe(25.5);
    expect(clampNonNegativeNumber('-10')).toBe(0);
    expect(clampNonNegativeNumber('450')).toBe(450);
  });
});
