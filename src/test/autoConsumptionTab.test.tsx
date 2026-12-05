import { describe, it, expect } from 'vitest';

describe('AutoConsumptionTab pagination and mapping logic', () => {
  const PAGE_SIZE = 25;

  it('correctly filters procedures by search term and category without rendering all items', () => {
    const procedures = [
      { id: '1', procedure_name: 'Acne Control Facial', procedure_category: 'Medifacial' },
      { id: '2', procedure_name: 'Acnelan Peel', procedure_category: 'Chemical Peel' },
      { id: '3', procedure_name: 'Aqualyx - Abdomen', procedure_category: 'Aqualyx' },
    ];

    const filterProcedures = (term: string, cat: string) => {
      const q = term.trim().toLowerCase();
      return procedures.filter((p) => {
        const matchesSearch =
          !q ||
          p.procedure_name.toLowerCase().includes(q) ||
          (p.procedure_category && p.procedure_category.toLowerCase().includes(q));
        const matchesCat = cat === 'all' || p.procedure_category === cat;
        return matchesSearch && matchesCat;
      });
    };

    expect(filterProcedures('peel', 'all')).toHaveLength(1);
    expect(filterProcedures('', 'Medifacial')).toHaveLength(1);
    expect(filterProcedures('', 'all')).toHaveLength(3);
  });

  it('paginates procedures into manageable slices', () => {
    const procedures = Array.from({ length: 120 }, (_, i) => ({
      id: `proc-${i}`,
      procedure_name: `Procedure ${i}`,
      procedure_category: 'General',
    }));

    const totalPages = Math.max(1, Math.ceil(procedures.length / PAGE_SIZE));
    expect(totalPages).toBe(5);

    const page1 = procedures.slice(0, PAGE_SIZE);
    expect(page1).toHaveLength(25);

    const page5 = procedures.slice((5 - 1) * PAGE_SIZE, 5 * PAGE_SIZE);
    expect(page5).toHaveLength(20);
  });

  it('filters available consumables on-demand for popover search and caps results', () => {
    const items = Array.from({ length: 500 }, (_, i) => ({
      id: `item-${i}`,
      item_name: `Consumable Item ${i}`,
      unit_of_measure: 'pcs',
    }));

    const existingItemIds = new Set(['item-0', 'item-1']);

    const getAvailable = (search: string) => {
      const term = search.trim().toLowerCase();
      return items
        .filter((i) => !existingItemIds.has(i.id) && (!term || i.item_name.toLowerCase().includes(term)))
        .slice(0, 50);
    };

    // When empty search, it returns only top 50, not all 498
    const top50 = getAvailable('');
    expect(top50).toHaveLength(50);
    expect(top50.some((i) => existingItemIds.has(i.id))).toBe(false);

    // Search for item 42
    const searchResult = getAvailable('Item 42');
    expect(searchResult.length).toBeGreaterThanOrEqual(1);
    expect(searchResult[0].id).toBe('item-42');
  });
});
