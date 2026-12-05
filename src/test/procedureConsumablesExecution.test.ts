import { describe, it, expect } from 'vitest';
import { type ProcedureSessionConsumable } from '@/doctor/components/procedures/ProcedureCheckInDialog';

describe('Procedure Consumables Execution (Mandatory vs Optional)', () => {
  const mockMappings = [
    {
      id: 'map-1',
      inventory_item_id: 'item-prp-tube',
      default_quantity: 2,
      is_required: true,
      notes: 'Required PRP collection tube',
      inventory_items: {
        id: 'item-prp-tube',
        item_name: 'PRP Blood Collection Tube',
        unit_of_measure: 'tubes',
        selling_price: 500,
        mrp: 600,
        current_stock: 45,
      },
    },
    {
      id: 'map-2',
      inventory_item_id: 'item-salicure',
      default_quantity: 1,
      is_required: false,
      notes: 'Optional topical application',
      inventory_items: {
        id: 'item-salicure',
        item_name: 'SALICURE 17% OINT',
        unit_of_measure: 'tubes',
        selling_price: 150,
        mrp: 180,
        current_stock: 20,
      },
    },
    {
      id: 'map-3',
      inventory_item_id: 'item-gloves',
      default_quantity: 1,
      is_required: true,
      notes: 'Sterile gloves',
      inventory_items: {
        id: 'item-gloves',
        item_name: 'Sterile Surgical Gloves',
        unit_of_measure: 'pairs',
        selling_price: 50,
        mrp: 60,
        current_stock: 100,
      },
    },
  ];

  const initializeConsumables = (
    mappings: typeof mockMappings,
    savedConsumables?: { inventory_item_id: string; quantity: number }[]
  ): ProcedureSessionConsumable[] => {
    const savedMap = new Map(savedConsumables?.map((s) => [s.inventory_item_id, s]));

    return mappings.map((m) => {
      const inv = m.inventory_items;
      const isRequired = !!m.is_required;
      const saved = savedMap.get(m.inventory_item_id);
      const qty = saved ? Number(saved.quantity) : Number(m.default_quantity) || 1;
      const selected = saved !== undefined ? true : isRequired;

      return {
        id: m.id || m.inventory_item_id,
        inventory_item_id: m.inventory_item_id,
        item_name: inv?.item_name || 'Consumable item',
        unit: inv?.unit_of_measure || 'units',
        default_quantity: Number(m.default_quantity) || 1,
        quantity: qty > 0 ? qty : 1,
        is_required: isRequired,
        selected: isRequired ? true : selected,
        current_stock: inv?.current_stock ?? null,
        selling_price: Number(inv?.selling_price) || 0,
        mrp: Number(inv?.mrp) || 0,
        notes: m.notes || null,
      };
    });
  };

  const toggleConsumable = (
    list: ProcedureSessionConsumable[],
    itemId: string,
    checked: boolean
  ): ProcedureSessionConsumable[] => {
    return list.map((c) => {
      if (c.inventory_item_id !== itemId) return c;
      if (c.is_required) return c; // Mandatory cannot be unchecked
      return { ...c, selected: checked };
    });
  };

  const updateQuantity = (
    list: ProcedureSessionConsumable[],
    itemId: string,
    newQty: number
  ): ProcedureSessionConsumable[] => {
    const qty = Math.max(1, newQty);
    return list.map((c) => {
      if (c.inventory_item_id !== itemId) return c;
      return { ...c, quantity: qty };
    });
  };

  it('pre-selects mandatory consumables and leaves optional consumables unchecked by default', () => {
    const items = initializeConsumables(mockMappings);

    const mandatoryItems = items.filter((i) => i.is_required);
    const optionalItems = items.filter((i) => !i.is_required);

    expect(mandatoryItems).toHaveLength(2);
    expect(optionalItems).toHaveLength(1);

    // Both mandatory items must be selected by default
    expect(mandatoryItems.every((i) => i.selected)).toBe(true);

    // Optional item (SALICURE) must NOT be selected by default
    expect(optionalItems[0].selected).toBe(false);
    expect(optionalItems[0].item_name).toBe('SALICURE 17% OINT');
  });

  it('prevents unchecking mandatory consumables', () => {
    const items = initializeConsumables(mockMappings);

    // Attempt to uncheck a mandatory item
    const updated = toggleConsumable(items, 'item-prp-tube', false);
    const prpTube = updated.find((i) => i.inventory_item_id === 'item-prp-tube');

    expect(prpTube?.selected).toBe(true);
  });

  it('allows the therapist to check and uncheck optional consumables when used during procedure', () => {
    const items = initializeConsumables(mockMappings);

    // Check the optional item
    const checkedList = toggleConsumable(items, 'item-salicure', true);
    const salicureChecked = checkedList.find((i) => i.inventory_item_id === 'item-salicure');
    expect(salicureChecked?.selected).toBe(true);

    // Uncheck the optional item
    const uncheckedList = toggleConsumable(checkedList, 'item-salicure', false);
    const salicureUnchecked = uncheckedList.find((i) => i.inventory_item_id === 'item-salicure');
    expect(salicureUnchecked?.selected).toBe(false);
  });

  it('allows adjusting quantity for selected consumables', () => {
    const items = initializeConsumables(mockMappings);

    // Update PRP tube quantity from 2 to 4
    const updated = updateQuantity(items, 'item-prp-tube', 4);
    const prpTube = updated.find((i) => i.inventory_item_id === 'item-prp-tube');
    expect(prpTube?.quantity).toBe(4);

    // Clamps negative/zero quantity to minimum 1
    const clamped = updateQuantity(items, 'item-prp-tube', 0);
    const prpTubeClamped = clamped.find((i) => i.inventory_item_id === 'item-prp-tube');
    expect(prpTubeClamped?.quantity).toBe(1);
  });

  it('formats the recorded consumables payload accurately with prices and auto_added flags', () => {
    const items = initializeConsumables(mockMappings);
    // Therapist included SALICURE with quantity 2
    const withSalicure = toggleConsumable(items, 'item-salicure', true);
    const withQty = updateQuantity(withSalicure, 'item-salicure', 2);

    const used = withQty.filter((c) => c.selected);
    expect(used).toHaveLength(3); // 2 mandatory + 1 optional

    const payload = used.map((c) => ({
      inventory_item_id: c.inventory_item_id,
      item_name: c.item_name,
      quantity: c.quantity,
      unit: c.unit,
      is_required: c.is_required,
      unit_cost: c.selling_price || c.mrp || 0,
      mrp: c.mrp || c.selling_price || 0,
      charged_price: c.selling_price || 0,
      is_auto_added: c.is_required,
    }));

    expect(payload).toEqual([
      {
        inventory_item_id: 'item-prp-tube',
        item_name: 'PRP Blood Collection Tube',
        quantity: 2,
        unit: 'tubes',
        is_required: true,
        unit_cost: 500,
        mrp: 600,
        charged_price: 500,
        is_auto_added: true,
      },
      {
        inventory_item_id: 'item-salicure',
        item_name: 'SALICURE 17% OINT',
        quantity: 2,
        unit: 'tubes',
        is_required: false,
        unit_cost: 150,
        mrp: 180,
        charged_price: 150,
        is_auto_added: false,
      },
      {
        inventory_item_id: 'item-gloves',
        item_name: 'Sterile Surgical Gloves',
        quantity: 1,
        unit: 'pairs',
        is_required: true,
        unit_cost: 50,
        mrp: 60,
        charged_price: 50,
        is_auto_added: true,
      },
    ]);
  });
});
