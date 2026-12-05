import { describe, expect, it } from 'vitest';
import { stockMovement, stockMovementTotals } from '@/lib/inventory/stockMovement';

describe('KAN-211 signed stock quantities', () => {
  it('four consumption deductions of -1 yield out 4 and net -4', () => {
    expect(stockMovementTotals(Array.from({ length: 4 }, () => ({ transaction_type: 'consumption', quantity: -1 })))).toEqual({ totalIn: 0, totalOut: 4, net: -4 });
  });
  it('handles positive legacy consumption without double negation', () => {
    expect(stockMovement('consumption', 1)).toBe(-1);
  });
  it('includes returned stock in net movement', () => {
    expect(stockMovementTotals([{ transaction_type: 'consumption', quantity: -4 }, { transaction_type: 'return', quantity: 1 }])).toEqual({ totalIn: 1, totalOut: 4, net: -3 });
  });
});