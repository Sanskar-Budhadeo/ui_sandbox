import { describe, expect, it, vi } from 'vitest';
const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
import { loadPackageVisitCoverage, requireUncoveredVisitItems, isCoveredVisitItem, isDuplicateCoveredVisitInvoice } from './packageVisitBilling';

describe('package visit billing', () => {
  const coverage = { covered: true, procedureIds: ['package-procedure'] };
  const duplicate = { status: 'pending', invoice_type: 'service', paid_amount: 0, total_amount: 2360, invoice_items: [{ item_type: 'service', item_name: 'ACNE PEEL FACE' }] };
  it('disregards the unpaid ₹2360 duplicate for the fully covered ACNE PEEL FACE visit', () => {
    const collectible = isDuplicateCoveredVisitInvoice(coverage, duplicate, ['ACNE PEEL FACE']) ? 0 : duplicate.total_amount;
    expect(collectible).toBe(0);
  });
  it('preserves collection for additional items', () => {
    expect(isDuplicateCoveredVisitInvoice(coverage, { ...duplicate, invoice_items: [...duplicate.invoice_items, { item_type: 'product', item_name: 'Sunscreen' }] }, ['ACNE PEEL FACE'])).toBe(false);
  });
  it('never disregards the original package invoice or invoices with money collected', () => {
    expect(isDuplicateCoveredVisitInvoice(coverage, { ...duplicate, invoice_type: 'package' }, ['ACNE PEEL FACE'])).toBe(false);
    expect(isDuplicateCoveredVisitInvoice(coverage, { ...duplicate, paid_amount: 100 }, ['ACNE PEEL FACE'])).toBe(false);
  });
  it('excludes covered procedures but keeps separately identified extra services', () => {
    expect(isCoveredVisitItem(coverage, { item_type: 'service', item_id: 'package-procedure' })).toBe(true);
    expect(isCoveredVisitItem(coverage, { item_type: 'service', item_id: 'extra', item_name: 'ACNE PEEL FACE' }, ['ACNE PEEL FACE'])).toBe(false);
  });
  it('resolves only this clinic and visit, preserving the original package invoice', async () => {
    const queries: any[] = [];
    from.mockImplementation((table: string) => {
      const result = table === 'appointments' ? { data: { procedure_id: 'extra', payment_status: 'paid' }, error: null } : { data: [{ procedure_id: 'package-procedure', patient_package_id: 'package-A', patient_packages: { invoice_id: 'invoice-A' } }], error: null };
      const q: any = { then: (resolve: any) => Promise.resolve(result).then(resolve) };
      for (const m of ['select', 'eq', 'neq', 'maybeSingle']) q[m] = vi.fn(() => q);
      queries.push(q); return q;
    });
    const result = await loadPackageVisitCoverage('clinic-A', 'patient-A', 'visit-A');
    expect(queries[0].eq).toHaveBeenCalledWith('clinic_id', 'clinic-A');
    expect(queries[1].eq).toHaveBeenCalledWith('appointment_id', 'visit-A');
    expect(queries[1].eq).toHaveBeenCalledWith('patient_packages.clinic_id', 'clinic-A');
    expect(result).toEqual({ covered: true, procedureIds: ['package-procedure'], patientPackageId: 'package-A', invoiceId: 'invoice-A' });
  });
  it('rejects a second bill for the covered procedure', () => {
    expect(() => requireUncoveredVisitItems(coverage, [{ item_type: 'procedure', ref_id: 'package-procedure' }])).toThrow('covered by the package');
  });
  it('allows extra services and products on a covered visit', () => {
    expect(() => requireUncoveredVisitItems(coverage, [{ item_type: 'procedure', ref_id: 'extra' }, { item_type: 'product', ref_id: 'product' }])).not.toThrow();
  });
  it('leaves non-package visits unchanged', () => {
    expect(() => requireUncoveredVisitItems({ covered: false, procedureIds: [] }, [{ item_type: 'procedure', ref_id: 'package-procedure' }])).not.toThrow();
  });
});