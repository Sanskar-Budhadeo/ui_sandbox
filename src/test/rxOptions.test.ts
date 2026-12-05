import { describe, it, expect } from 'vitest';
import { mergeRxOptions, RX_DEFAULTS } from '@/shared/hooks/useRxOptions';

describe('prescription dropdown lists', () => {
  it('uses the standard list when the clinic has none', () => {
    expect(mergeRxOptions([]).rx_dosage).toEqual(RX_DEFAULTS.rx_dosage);
  });
  it("replaces only the type the clinic customised", () => {
    const o = mergeRxOptions([{ lookup_type: 'rx_frequency', value_code: '1-0-1', value_label: 'Subah-Shaam' }]);
    expect(o.rx_frequency).toEqual([{ value: '1-0-1', label: 'Subah-Shaam' }]);
    expect(o.rx_timing).toEqual(RX_DEFAULTS.rx_timing);
  });
});
