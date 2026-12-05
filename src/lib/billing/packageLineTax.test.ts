import { describe, expect, it } from 'vitest';
import { packageLineTax, packageTaxMode } from './packageLineTax';

describe('package GST on a sale bill (KAN-41)', () => {
  it('a package with tax turned off adds no GST', () => {
    const mode = packageTaxMode({ tax_enabled: false });
    expect(packageLineTax(30000, 18, mode)).toEqual({ unit_price: 30000, tax_percent: 0 });
  });

  it('a package taxed on redemption adds no GST at sale', () => {
    expect(packageTaxMode({ tax_enabled: true, tax_phase: 'on_redeem' })).toBe('none');
  });

  it('a GST-inclusive package line totals exactly its price', () => {
    const line = packageLineTax(30000, 18, packageTaxMode({ tax_enabled: true, tax_mode: 'inclusive' }));
    expect(Math.round(line.unit_price * (1 + line.tax_percent / 100) * 100) / 100).toBe(30000);
  });

  it('a no-GST clinic never adds GST to a package', () => {
    expect(packageTaxMode({ tax_enabled: true, tax_mode: 'exclusive' }, true)).toBe('none');
  });
});
