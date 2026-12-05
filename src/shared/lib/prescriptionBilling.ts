import { supabase } from '@/integrations/supabase/client';
import type { PrescriptionData } from '@/doctor/hooks/useVoicePrescription';

const code = (p: string) =>
  `${p}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

export type PriceTaxMode = 'inclusive' | 'exclusive' | 'none';

/** One bill line. inclusive = price already has GST in it; exclusive = GST added on top; none = no tax. */
export const taxLine = (unit: number, qty: number, pct: number, mode: PriceTaxMode = 'exclusive') => {
  const gross = unit * qty;
  const rate = mode === 'none' ? 0 : pct;
  let taxable: number, tax: number;
  if (mode === 'inclusive') {
    taxable = Number((gross / (1 + rate / 100)).toFixed(2));
    tax = Number((gross - taxable).toFixed(2));
  } else {
    taxable = gross;
    tax = Number(((gross * rate) / 100).toFixed(2));
  }
  const cgst = Number((tax / 2).toFixed(2));
  return { rate, taxable, tax, cgst, sgst: Number((tax - cgst).toFixed(2)), total: Number((taxable + tax).toFixed(2)) };
};

const asMode = (v: any): PriceTaxMode | null => (v === 'inclusive' || v === 'exclusive' || v === 'none' ? v : null);

/** No-GST clinic/branch wins; then the item's own master setting; then the clinic default (exclusive if unset). */
export async function getPriceTaxModeResolver(clinicId?: string | null, branchId?: string | null) {
  const { data: clinic } = clinicId
    ? await (supabase as any).from('clinics').select('tax_mode, settings').eq('id', clinicId).maybeSingle()
    : { data: null };
  let noGst = clinic?.tax_mode === 'none';
  if (branchId) {
    const { data: b } = await (supabase as any).from('clinic_branches').select('tax_mode').eq('id', branchId).maybeSingle();
    if (b?.tax_mode === 'none') noGst = true;
    else if (b?.tax_mode === 'gst') noGst = false;
  }
  const clinicDefault: PriceTaxMode = asMode(clinic?.settings?.default_price_tax_mode) || 'exclusive';
  return (itemMode: any): PriceTaxMode => (noGst ? 'none' : asMode(itemMode) || clinicDefault);
}

/**
 * On prescription save: ticked lab tests become lab orders, products become sold lines,
 * all on one unpaid invoice so they appear in the lab portal, billing and the patient's visit.
 * Returns the data with those rows marked done, so saving again never books twice.
 */
export async function bookPrescriptionExtras(
  data: PrescriptionData,
  ctx: { clinicId?: string | null; patientId?: string | null; doctorId?: string | null; appointmentId?: string | null },
): Promise<{ data: PrescriptionData; labs: number; products: number }> {
  const labs = (data.lab_tests || []).filter((l) => l.book_in_lab && !l.ordered && (l.name || '').trim());
  const prods = (data.products || []).filter((p) => !p.billed && p.inventory_item_id && p.quantity > 0);
  if (!labs.length && !prods.length) return { data, labs: 0, products: 0 };
  if (!ctx.clinicId || !ctx.patientId) throw new Error('Clinic and patient are needed to book lab tests or sell products');

  let branchId: string | null = null;
  if (ctx.appointmentId) {
    const { data: a } = await supabase.from('appointments').select('branch_id').eq('id', ctx.appointmentId).maybeSingle();
    branchId = (a as any)?.branch_id || null;
  }

  const modeFor = await getPriceTaxModeResolver(ctx.clinicId, branchId);
  const prodModes: Record<string, any> = {};
  const prodIds = prods.map((p) => p.inventory_item_id).filter(Boolean) as string[];
  if (prodIds.length) {
    const { data: pm } = await (supabase as any).from('inventory_items').select('id, price_tax_mode').in('id', prodIds);
    (pm || []).forEach((r: any) => { prodModes[r.id] = r.price_tax_mode; });
  }

  // Lab orders
  const ids = labs.map((l) => l.test_id).filter(Boolean) as string[];
  const cat: Record<string, any> = {};
  if (ids.length) {
    const { data: c } = await (supabase as any).from('lab_test_catalog').select('id, category, price, gst_percent, hsn_code, price_tax_mode').in('id', ids);
    (c || []).forEach((r: any) => { cat[r.id] = r; });
  }
  let orders: any[] = [];
  if (labs.length) {
    const { data: o, error } = await (supabase as any).from('lab_test_orders').insert(labs.map((l) => ({
      order_number: code('LAB'), clinic_id: ctx.clinicId, branch_id: branchId, patient_id: ctx.patientId,
      doctor_id: ctx.doctorId || ctx.patientId, test_id: l.test_id || null, test_name: l.name.trim(),
      test_category: (l.test_id && cat[l.test_id]?.category) || null, appointment_id: ctx.appointmentId || null,
      clinical_notes: l.instructions || null, priority: 'routine', status: 'pending',
    }))).select('id');
    if (error) throw error;
    orders = o || [];
  }

  // One invoice for everything
  const items = [
    ...labs.map((l, i) => {
      const m = (l.test_id && cat[l.test_id]) || {};
      const c = taxLine(Number(m.price || 0), 1, Number(m.gst_percent || 0), modeFor(m.price_tax_mode));
      return { item_type: 'lab_test', item_name: l.name.trim(), quantity: 1, unit_price: Number(m.price || 0), tax_percent: c.rate,
        tax_amount: c.tax, cgst_amount: c.cgst, sgst_amount: c.sgst, total_amount: c.total, hsn_code: m.hsn_code || null, ref_id: orders[i]?.id || null, _taxable: c.taxable };
    }),
    ...prods.map((p) => {
      const c = taxLine(Number(p.unit_price || 0), p.quantity, Number(p.gst_percent || 0), modeFor(p.inventory_item_id ? prodModes[p.inventory_item_id] : null));
      return { item_type: 'product', item_name: p.name, quantity: p.quantity, unit_price: Number(p.unit_price || 0), tax_percent: c.rate,
        tax_amount: c.tax, cgst_amount: c.cgst, sgst_amount: c.sgst, total_amount: c.total, hsn_code: p.hsn_code || null,
        inventory_item_id: p.inventory_item_id, sold_by: p.sold_by || null, _taxable: c.taxable };
    }),
  ];
  const sub = items.reduce((s, i) => s + i._taxable, 0);
  const tax = items.reduce((s, i) => s + i.tax_amount, 0);
  const targetInvoiceType = prods.length ? 'product' : 'lab';
  let targetInvoiceId: string | null = null;

  if (ctx.appointmentId) {
    const { data: existingInvs } = await (supabase as any)
      .from('invoices')
      .select('id, invoice_type, subtotal, tax_amount, cgst_total, sgst_total, total_amount')
      .eq('clinic_id', ctx.clinicId)
      .eq('token_id', ctx.appointmentId)
      .not('status', 'in', '("cancelled","void","voided","refunded","paid","sent","closed")')
      .order('created_at', { ascending: false });

    const match = (existingInvs || []).find((inv: any) => inv.invoice_type === targetInvoiceType)
      || (existingInvs || []).find((inv: any) => inv.invoice_type !== 'package');

    if (match) {
      targetInvoiceId = match.id;
      // The item trigger adds only the new line amounts and preserves saved reductions.
    }
  }

  if (!targetInvoiceId) {
    const { data: inv, error: invErr } = await (supabase as any).from('invoices').insert({
      clinic_id: ctx.clinicId, branch_id: branchId, patient_id: ctx.patientId, doctor_id: ctx.doctorId || null,
      token_id: ctx.appointmentId || null,
      // Blank number: the database gives the clinic's next invoice number (KAN-162).
      invoice_number: '',
      invoice_type: targetInvoiceType, subtotal: sub, tax_amount: tax,
      cgst_total: items.reduce((s, i) => s + i.cgst_amount, 0), sgst_total: items.reduce((s, i) => s + i.sgst_amount, 0),
      // 'unpaid' (not 'draft') so Collect Payment accepts it.
      discount_amount: 0, total_amount: Number((sub + tax).toFixed(2)), payment_status: 'unpaid', status: 'unpaid',
    }).select('id').single();
    if (invErr) throw invErr;
    targetInvoiceId = inv.id;
  }

  const { error: itErr } = await (supabase as any).from('invoice_items')
    .insert(items.map(({ _taxable, ...i }) => ({ ...i, invoice_id: targetInvoiceId })));
  if (itErr) throw itErr;

  return {
    labs: labs.length,
    products: prods.length,
    data: {
      ...data,
      lab_tests: (data.lab_tests || []).map((l) => (labs.includes(l) ? { ...l, ordered: true } : l)),
      products: (data.products || []).map((p) => (prods.includes(p) ? { ...p, billed: true } : p)),
    },
  };
}
