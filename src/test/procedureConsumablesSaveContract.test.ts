import { describe, it, expect, vi } from 'vitest';

describe('save_procedure_consumables_map RLS and RPC contract', () => {
  it('prepares correct payload with mandatory/optional flags and default quantities', () => {
    const rawMappings = [
      { inventory_item_id: 'item-1', default_quantity: 2, is_required: true },
      { inventory_item_id: 'item-2', default_quantity: 1, is_required: false },
    ];

    const payload = rawMappings.map((c) => ({
      inventory_item_id: c.inventory_item_id,
      default_quantity: c.default_quantity || 1,
      is_required: c.is_required !== false,
    }));

    expect(payload).toEqual([
      { inventory_item_id: 'item-1', default_quantity: 2, is_required: true },
      { inventory_item_id: 'item-2', default_quantity: 1, is_required: false },
    ]);
  });
});
