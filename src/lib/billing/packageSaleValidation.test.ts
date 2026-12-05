import { describe, expect, it } from 'vitest';
import { requirePackageDoctor, requirePackageAmounts } from './packageSaleValidation';

describe('package sale doctor requirement', () => {
  it('rejects package sales without a doctor', () => {
    expect(() => requirePackageDoctor(1, null)).toThrow();
    expect(() => requirePackageDoctor(2, '')).toThrow();
  });
  it('rejects malformed doctor IDs', () => {
    expect(() => requirePackageDoctor(1, 'staff')).toThrow();
  });
  it('accepts a selected doctor for package sales', () => {
    expect(() => requirePackageDoctor(1, '11111111-1111-4111-8111-111111111111')).not.toThrow();
  });
  it('leaves ordinary invoices without a doctor unchanged', () => {
    expect(() => requirePackageDoctor(0, null)).not.toThrow();
  });
});

describe('package sale amounts', () => {
  it('rejects negative package prices before saving', () => {
    expect(() => requirePackageAmounts(-1, 0, 0, [0, 0, 0])).toThrow('zero or greater');
    expect(() => requirePackageAmounts(NaN, 0, 0, [0, 0, 0])).toThrow('zero or greater');
    expect(() => requirePackageAmounts(0, 0, 0, [0, 0, 0])).not.toThrow();
  });
  it('rejects stale benefits after a price reduction', () => {
    expect(() => requirePackageAmounts(100, 100, 0, [80, 30, 0])).toThrow('exceed the current total');
    expect(() => requirePackageAmounts(100, 100, 0, [70, 30, 0])).not.toThrow();
  });
  it('requires reapplying a coupon larger than the current selling price', () => {
    expect(() => requirePackageAmounts(100, 0, 110, [0, 0, 0])).toThrow('Reapply the coupon');
  });
});