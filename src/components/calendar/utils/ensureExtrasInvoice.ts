import { supabase } from '@/integrations/supabase/client';
import { loadPackageVisitCoverage, isCoveredVisitItem } from '@/lib/billing/packageVisitBilling';

/**
 * For package-covered visits (no appointment invoice exists), create an unpaid
 * invoice for priced services that aren't billed yet, so they show in Billing.
 * Returns { invoiceId, amount } or null when nothing was created.
 */
export const ensureExtrasInvoice = async (
  appointmentId: string,
): Promise<{ invoiceId: string; amount: number } | null> => {
  const sb: any = supabase;
  const { data: appt } = await sb
    .from('appointments')
    .select('clinic_id, branch_id, doctor_id, patient_id')
    .eq('id', appointmentId)
    .maybeSingle();
  if (!appt?.clinic_id || !appt.patient_id) return null;
  const coverage = await loadPackageVisitCoverage(appt.clinic_id, appt.patient_id, appointmentId);
  const { data: procedures } = coverage.procedureIds.length
    ? await sb.from('clinic_procedures').select('procedure_name').eq('clinic_id', appt.clinic_id).in('id', coverage.procedureIds)
    : { data: [] };
  const coveredNames = (procedures || []).map((p: any) => p.procedure_name);

  const { data: existing } = await sb
    .from('invoices')
    .select('id, invoice_items(item_name)')
    .eq('token_id', appointmentId)
    .eq('clinic_id', appt.clinic_id)
    .neq('invoice_type', 'package')
    .not('status', 'in', '(cancelled,void,refunded)');

  // Non-package visits without an invoice are billed by the normal payment flow.
  if (!existing || existing.length === 0) {
    if (!coverage.covered) return null;
  }

  const billed = new Map<string, number>();
  (existing || []).forEach((inv: any) => (inv.invoice_items || []).forEach((it: any) => {
    billed.set(it.item_name, (billed.get(it.item_name) || 0) + 1);
  }));

  const { data: svcs } = await sb
    .from('appointment_services')
    .select('service_name, price, procedure_id')
    .eq('appointment_id', appointmentId)
    .gt('price', 0);
  const items = (svcs || []).filter((s: any) => {
    if (isCoveredVisitItem(coverage, { item_type: 'service', item_id: s.procedure_id, item_name: s.service_name }, coveredNames)) return false;
    const n = billed.get(s.service_name) || 0;
    if (n > 0) { billed.set(s.service_name, n - 1); return false; }
    return true;
  }).map((s: any) => ({
    item_name: s.service_name,
    item_type: 'service',
    item_id: s.procedure_id || null,
    quantity: 1,
    unit_price: Number(s.price),
    total_amount: Number(s.price),
  }));
  if (items.length === 0) return null;

  const total = items.reduce((a: number, i: any) => a + i.total_amount, 0);
  const { data: u } = await supabase.auth.getUser();
  const { data: inv, error } = await supabase.rpc('create_invoice_with_items', {
    _invoice: {
      clinic_id: appt.clinic_id,
      branch_id: appt.branch_id,
      doctor_id: appt.doctor_id,
      patient_id: appt.patient_id,
      token_id: appointmentId,
      invoice_type: 'service',
      subtotal: total,
      total_amount: total,
      paid_amount: 0,
      status: 'unpaid',
      payment_status: 'unpaid',
      notes: 'Extra services added to visit',
      created_by: u.user?.id ?? null,
      invoice_number: '',
    } as any,
    _items: items as any,
    _payments: [] as any,
  });
  if (error) throw error;
  return { invoiceId: (inv as any)?.id, amount: total };
};
