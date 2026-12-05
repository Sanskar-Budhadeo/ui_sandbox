import { describe, it, expect, vi } from 'vitest';

const from = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (...a: any[]) => from(...a) } }));
import { bookPrescriptionExtras } from '@/shared/lib/prescriptionBilling';

const base: any = { medications: [], procedures: [], diagnosis: '', instructions: '', warnings: [], followUp: '', notes: '' };

describe('prescription lab booking & product sale', () => {
  it('unticked lab tests (done outside) are not booked or billed', async () => {
    const r = await bookPrescriptionExtras({ ...base, lab_tests: [{ name: 'CBC', book_in_lab: false }] }, { clinicId: 'c', patientId: 'p' });
    expect(r.labs).toBe(0);
    expect(from).not.toHaveBeenCalled();
  });
  it('already booked tests and billed products are never booked twice', async () => {
    const r = await bookPrescriptionExtras({ ...base,
      lab_tests: [{ name: 'CBC', book_in_lab: true, ordered: true }],
      products: [{ inventory_item_id: 'i', name: 'Sunscreen', quantity: 1, unit_price: 500, billed: true }],
    }, { clinicId: 'c', patientId: 'p' });
    expect(r.labs + r.products).toBe(0);
    expect(from).not.toHaveBeenCalled();
  });
});

import { taxLine } from '@/shared/lib/prescriptionBilling';

describe('lab/product GST modes (₹1,000 at 18%)', () => {
  it('inclusive: total stays ₹1,000, GST taken out', () => {
    const c = taxLine(1000, 1, 18, 'inclusive');
    expect(c.taxable).toBe(847.46); expect(c.tax).toBe(152.54); expect(c.total).toBe(1000);
  });
  it('exclusive: GST added on top → ₹1,180', () => {
    expect(taxLine(1000, 1, 18, 'exclusive').total).toBe(1180);
  });
  it('no GST: ₹1,000 with zero tax', () => {
    const c = taxLine(1000, 1, 18, 'none');
    expect(c.tax).toBe(0); expect(c.total).toBe(1000); expect(c.rate).toBe(0);
  });
});

describe('prescription bill is tied to the visit', () => {
  it('invoice carries the appointment as its visit, and no-GST clinic bills zero tax', async () => {
    const inserts: Record<string, any> = {};
    const chain = (table: string): any => {
      const rows: Record<string, any> = {
        appointments: { branch_id: null }, clinics: { tax_mode: 'none', settings: {} },
      };
      const q: any = {
        select: () => q, eq: () => q, not: () => q, order: () => Promise.resolve({ data: [] }),
        update: () => q,
        in: () => Promise.resolve({ data: [{ id: 'i', price_tax_mode: 'exclusive' }] }),
        maybeSingle: () => Promise.resolve({ data: rows[table] }),
        single: () => Promise.resolve({ data: { id: 'inv' }, error: null }),
        insert: (v: any) => { inserts[table] = v; return table === 'invoice_items' ? Promise.resolve({ error: null }) : q; },
      };
      return q;
    };
    from.mockImplementation(chain);
    await bookPrescriptionExtras({ ...base, products: [{ inventory_item_id: 'i', name: 'Sunscreen', quantity: 1, unit_price: 1000, gst_percent: 18 }] },
      { clinicId: 'c', patientId: 'p', appointmentId: 'appt-1' });
    expect(inserts.invoices.token_id).toBe('appt-1');
    expect(inserts.invoices.tax_amount).toBe(0);
    expect(inserts.invoices.total_amount).toBe(1000);
  });

  it('appends to existing open invoice when adding another lab test without duplicate error', async () => {
    const inserts: Record<string, any> = {};
    const updates: Record<string, any> = {};
    const existingInvoice = {
      id: 'existing-inv-1',
      invoice_type: 'lab',
      subtotal: 500,
      tax_amount: 90,
      cgst_total: 45,
      sgst_total: 45,
      discount_amount: 100,
      total_amount: 490,
    };
    const chain = (table: string): any => {
      const rows: Record<string, any> = {
        appointments: { branch_id: null },
        clinics: { tax_mode: 'gst', settings: {} },
        lab_test_catalog: [{ id: 'test-2', price: 1000, gst_percent: 18, price_tax_mode: 'exclusive' }],
      };
      const q: any = {
        select: () => (table === 'lab_test_orders' ? Promise.resolve({ data: [{ id: 'lab-ord-2' }], error: null }) : q),
        eq: () => q, not: () => q,
        order: () => Promise.resolve({ data: [existingInvoice] }),
        update: (u: any) => { updates[table] = u; return q; },
        in: () => Promise.resolve({ data: rows[table] || [] }),
        maybeSingle: () => Promise.resolve({ data: rows[table] }),
        single: () => Promise.resolve({ data: { id: 'inv' }, error: null }),
        insert: (v: any) => {
          inserts[table] = v;
          return table === 'invoice_items' ? Promise.resolve({ error: null }) : q;
        },
      };
      return q;
    };
    from.mockImplementation(chain);
    const res = await bookPrescriptionExtras({
      ...base,
      lab_tests: [{ name: 'Lipid Profile', test_id: 'test-2', book_in_lab: true }],
    }, { clinicId: 'c', patientId: 'p', appointmentId: 'appt-1' });

    expect(res.labs).toBe(1);
    // Should NOT have created a new invoice!
    expect(inserts.invoices).toBeUndefined();
    // Never replace the discounted ₹490 header with subtotal + tax.
    // The database item trigger preserves its ₹100 reduction when appending.
    expect(updates.invoices).toBeUndefined();
    // Should have inserted item with existing invoice ID
    expect(inserts.invoice_items[0].invoice_id).toBe('existing-inv-1');
  });
});
