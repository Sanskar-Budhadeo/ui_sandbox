import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'test-user' } }) }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'test-clinic' } }) }));
vi.mock('@/components/billing/nonGst/useBillingSettings', () => ({
  useBillingSettings: () => ({
    isNoGst: true,
    procedureTaxPercent: 0,
    productTaxPercent: 0,
    consultationTaxPercent: 0,
    taxPercent: 0,
    getTaxRate: () => 0,
  }),
}));

import { useInvoiceBuilder } from '@/components/billing/core/useInvoiceBuilder';

describe('Invoice creation for visit consultation & custom items', () => {
  it('allows items with item_name even without ref_id (custom procedures / consultation)', () => {
    const { result } = renderHook(() => useInvoiceBuilder());

    // Initially no items
    expect(result.current.items).toHaveLength(0);
    expect(result.current.isValid).toBe(false);

    // Add a consultation / service line item by name
    act(() => {
      const uid = result.current.addItem('procedure');
      result.current.updateItemField(uid, 'item_name', 'Consultation');
      result.current.updateItemField(uid, 'unit_price', 7611);
      result.current.updateItemField(uid, 'quantity', 1);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].item_name).toBe('Consultation');
    expect(result.current.items[0].unit_price).toBe(7611);
    expect(result.current.hasUnselectedItems).toBe(false);
    expect(result.current.isValid).toBe(true);
    expect(result.current.totals.total).toBe(7611);
  });

  it('marks blank/unnamed items without ref_id as unselected and invalid', () => {
    const { result } = renderHook(() => useInvoiceBuilder());

    // Blank item added
    act(() => {
      result.current.addItem('procedure');
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.hasUnselectedItems).toBe(true);
    expect(result.current.isValid).toBe(false);
  });
});
