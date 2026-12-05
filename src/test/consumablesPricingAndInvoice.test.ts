import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  resolveProductOrMedicinePrice,
  backfillConsumablePrices,
} from '@/components/billing/invoice/resolveServicePrice';
import {
  normalizeInvoiceItems,
  zeroPricedItemNames,
} from '@/components/billing/invoice/normalizeInvoiceItems';

// Mock supabase client
vi.mock('@/integrations/supabase/client', () => {
  return {
    supabase: {
      from: vi.fn((table: string) => {
        if (table === 'inventory_items') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn((field: string, val: any) => {
                const chain: any = {
                  eq: vi.fn(() => chain),
                  or: vi.fn(() => chain),
                  ilike: vi.fn((f: string, pattern: string) => {
                    if (pattern.includes('2-INOVA TAB')) {
                      // Simulating item found with selling_price 100
                      return {
                        order: vi.fn(() => ({
                          limit: vi.fn(() => Promise.resolve({
                            data: [{
                              id: 'inv-1',
                              item_name: '2-INOVA TAB',
                              selling_price: 100,
                              mrp: 50,
                              gst_percent: 5,
                              hsn_code: '300490',
                            }],
                          })),
                        })),
                      };
                    }
                    if (pattern.includes('UNPRICED-INV')) {
                      // Simulating item with 0 selling price in inventory
                      return {
                        order: vi.fn(() => ({
                          limit: vi.fn(() => Promise.resolve({
                            data: [{
                              id: 'inv-2',
                              item_name: 'UNPRICED-INV',
                              selling_price: 0,
                              mrp: 0,
                              gst_percent: 5,
                            }],
                          })),
                        })),
                      };
                    }
                    return {
                      order: vi.fn(() => ({
                        limit: vi.fn(() => Promise.resolve({ data: [] })),
                      })),
                    };
                  }),
                };
                return chain;
              }),
            })),
          };
        }

        if (table === 'medications') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => {
                const chain: any = {
                  eq: vi.fn(() => chain),
                  or: vi.fn(() => chain),
                  ilike: vi.fn((f: string, pattern: string) => {
                    if (pattern.includes('UNPRICED-INV') || pattern.includes('MED-ONLY')) {
                      return {
                        order: vi.fn(() => ({
                          limit: vi.fn(() => Promise.resolve({
                            data: [{
                              id: 'med-1',
                              name: 'MED-ONLY',
                              selling_price: 150,
                              mrp: 180,
                              gst_percent: 5,
                            }],
                          })),
                        })),
                      };
                    }
                    return {
                      order: vi.fn(() => ({
                        limit: vi.fn(() => Promise.resolve({ data: [] })),
                      })),
                    };
                  }),
                };
                return chain;
              }),
            })),
          };
        }

        if (table === 'clinic_procedures') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                ilike: vi.fn(() => ({
                  order: vi.fn(() => ({
                    maybeSingle: vi.fn(() => Promise.resolve({ data: null })),
                  })),
                  not: vi.fn(() => ({
                    limit: vi.fn(() => ({
                      maybeSingle: vi.fn(() => Promise.resolve({ data: null })),
                    })),
                  })),
                })),
              })),
            })),
          };
        }

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ data: [] })),
          })),
        };
      }),
    },
  };
});

describe('Consumables & Medicine Pricing in Billing & Take Payment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves product price from inventory_items', async () => {
    const res = await resolveProductOrMedicinePrice('2-INOVA TAB', 'clinic-123');
    expect(res.price).toBe(100);
    expect(res.name).toBe('2-INOVA TAB');
    expect(res.gstPercent).toBe(5);
  });

  it('falls back to medications table if inventory_items has 0 price or is missing', async () => {
    const res = await resolveProductOrMedicinePrice('UNPRICED-INV', 'clinic-123');
    expect(res.price).toBe(150);
    expect(res.name).toBe('MED-ONLY');
  });

  it('backfills consumable prices and calculates totalCost correctly', async () => {
    const consumables = [
      { name: '2-INOVA TAB', quantity: 2, unitCost: 0, totalCost: 0 },
      { name: 'MED-ONLY', quantity: 1, unitCost: 0, totalCost: 0 },
      { name: 'ALREADY-PRICED', quantity: 3, unitCost: 50, totalCost: 150 },
    ];

    const backfilled = await backfillConsumablePrices(consumables, 'clinic-123');
    expect(backfilled[0].unitCost).toBe(100);
    expect(backfilled[0].totalCost).toBe(200); // 100 * 2

    expect(backfilled[1].unitCost).toBe(150);
    expect(backfilled[1].totalCost).toBe(150); // 150 * 1

    expect(backfilled[2].unitCost).toBe(50);
    expect(backfilled[2].totalCost).toBe(150); // 50 * 3
  });

  it('normalizes invoice line items with ₹0 consumables and passes zeroPricedItemNames check', async () => {
    const rawItems = [
      {
        item_type: 'service',
        item_name: 'Acne Control Facial',
        unit_price: 6000,
        quantity: 1,
        tax_percent: 18,
      },
      {
        item_type: 'consumable',
        item_name: '2-INOVA TAB',
        unit_price: 0,
        quantity: 1,
        tax_percent: 5,
      },
    ];

    const normalized = await normalizeInvoiceItems(rawItems, 'clinic-123');

    // Consumable should be resolved to 100
    const consumableItem = normalized.find(i => i.item_name === '2-INOVA TAB');
    expect(consumableItem).toBeDefined();
    expect(consumableItem?.unit_price).toBe(100);
    expect((consumableItem as { total_amount?: number } | undefined)?.total_amount).toBe(105); // 100 + 5% tax

    // zeroPricedItemNames must NOT flag the consumable
    const zeroNames = zeroPricedItemNames(normalized);
    expect(zeroNames).toEqual([]);
  });
});
