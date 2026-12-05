import { supabase } from '@/integrations/supabase/client';

export interface PackageVisitCoverage {
  covered: boolean;
  procedureIds: string[];
  patientPackageId?: string;
  invoiceId?: string;
}

export interface VisitBillingItem {
  item_type: string;
  ref_id?: string | null;
  item_id?: string | null;
  item_name?: string | null;
}

/** Names support old auto-invoices which omitted procedure IDs; all lines must match. */
export function isCoveredVisitItem(coverage: PackageVisitCoverage, item: VisitBillingItem, coveredNames: string[] = []): boolean {
  if (!coverage.covered || !['procedure', 'service', 'consultation'].includes(item.item_type)) return false;
  const id = item.ref_id || item.item_id;
  if (id) return coverage.procedureIds.includes(id);
  const name = item.item_name?.trim().toLowerCase();
  return !!name && coveredNames.some(n => n.trim().toLowerCase() === name);
}

/** Disregard only unpaid duplicate visit drafts, never package sales, payments or extras. */
export function isDuplicateCoveredVisitInvoice(
  coverage: PackageVisitCoverage,
  invoice: { invoice_type?: string | null; status?: string | null; paid_amount?: number | string | null; invoice_items?: VisitBillingItem[] | null },
  coveredNames: string[] = [],
): boolean {
  return coverage.covered && invoice.invoice_type !== 'package'
    && ['draft', 'pending', 'unpaid'].includes(String(invoice.status))
    && Number(invoice.paid_amount || 0) === 0
    && !!invoice.invoice_items?.length
    && invoice.invoice_items.every(item => isCoveredVisitItem(coverage, item, coveredNames));
}

/** Resolve only this visit, patient and clinic; never infer coverage from another package. */
export async function loadPackageVisitCoverage(clinicId: string, patientId: string, appointmentId?: string): Promise<PackageVisitCoverage> {
  if (!appointmentId) return { covered: false, procedureIds: [] };
  if (!clinicId || !patientId) throw new Error('Clinic and patient are required to verify this visit');
  const { data: appointment, error } = await supabase.from('appointments')
    .select('id, procedure_id, payment_status').eq('id', appointmentId)
    .eq('clinic_id', clinicId).eq('patient_id', patientId).maybeSingle();
  if (error) throw error;
  if (!appointment) return { covered: false, procedureIds: [] };
  const { data: usages, error: usageError } = await supabase.from('package_session_usage')
    .select('procedure_id, patient_package_id, patient_packages!inner(clinic_id, patient_id, invoice_id)')
    .eq('appointment_id', appointmentId).eq('patient_packages.clinic_id', clinicId)
    .eq('patient_packages.patient_id', patientId).neq('status', 'cancelled');
  if (usageError) throw usageError;
  const usage = usages?.[0];
  const covered = appointment.payment_status === 'package_covered' || !!usage;
  const parent = usage?.patient_packages;
  return {
    covered,
    procedureIds: covered ? [...new Set((usages?.length ? usages.map(u => u.procedure_id) : [appointment.procedure_id]).filter((id): id is string => !!id))] : [],
    patientPackageId: usage?.patient_package_id,
    invoiceId: parent?.invoice_id || undefined,
  };
}

export function requireUncoveredVisitItems(coverage: PackageVisitCoverage, items: { item_type: string; ref_id?: string | null }[]): void {
  if (!coverage.covered) return;
  if (!coverage.procedureIds.length && items.some(i => ['procedure', 'service', 'consultation'].includes(i.item_type))) {
    throw new Error('Package coverage could not be resolved. Check the visit before billing services.');
  }
  if (items.some(i => ['procedure', 'service', 'consultation'].includes(i.item_type) && !!i.ref_id && coverage.procedureIds.includes(i.ref_id))) {
    throw new Error('This procedure is covered by the package. Collect installments on the original package invoice; bill only extra items here.');
  }
}