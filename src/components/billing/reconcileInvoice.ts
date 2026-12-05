/**
 * Invoice self-healing / reconciliation.
 *
 * Snapping the invoice total to the collected amount (`snapTotalToPaid`) only ran
 * at the moment of collection, so any invoice written before that logic existed —
 * or by a write path that partially failed — keeps a stale `total_amount` forever
 * and shows a phantom ₹0.01–₹1 balance.
 *
 * `reconcileInvoiceIfNeeded` repairs such rows on read: it recomputes taxable/GST
 * from the collected amount, persists the snapped total and correct payment
 * status, and records an audit row. It is a no-op for genuine partial payments
 * (balance greater than the tolerance) and for already-consistent invoices.
 */
import { supabase } from '@/integrations/supabase/client';
import {
  SETTLEMENT_TOLERANCE,
  applyReverseGstFromBlend,
  snapTotalToPaid,
} from './applyReverseGst';
import { logSettlementAudit } from './settlementAudit';
import { isFinalizedInvoice } from '@/lib/billing/invoiceSettlement';

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

export interface ReconcilableInvoice {
  id: string;
  invoice_number?: string | null;
  clinic_id?: string | null;
  patient_id?: string | null;
  total_amount?: number | string | null;
  paid_amount?: number | string | null;
  taxable_amount?: number | string | null;
  subtotal?: number | string | null;
  tax_amount?: number | string | null;
  discount_amount?: number | string | null;
  payment_status?: string | null;
  status?: string | null;
}

export interface ReconcileResult {
  reconciled: boolean;
  reason?: 'tolerance_residual' | 'status_mismatch' | 'not_needed' | 'error';
  snappedTotal?: number;
  finalBalance?: number;
  paymentStatus?: string;
}

const paidStatus = (s?: string | null) => (s || '').toLowerCase() === 'paid';

/**
 * Decides whether an invoice row is inconsistent in a way we can safely repair.
 * Returns null when nothing should change.
 */
export function needsReconcile(
  invoice: ReconcilableInvoice | null | undefined
): null | 'tolerance_residual' | 'status_mismatch' {
  if (!invoice?.id) return null;
  if (isFinalizedInvoice(invoice)) return null;
  const total = round2(num(invoice.total_amount));
  const paid = round2(num(invoice.paid_amount));
  if (paid <= 0 || total <= 0) return null;

  const balance = round2(total - paid);

  // Phantom residual: collected clears the total within GST rounding tolerance.
  if (balance > 0 && balance <= SETTLEMENT_TOLERANCE) return 'tolerance_residual';

  // Fully (or over-) paid but the row never flipped to `paid`.
  if (balance <= 0 && !paidStatus(invoice.payment_status)) return 'status_mismatch';

  return null;
}

/**
 * Repairs an invoice in place when `needsReconcile` flags it. Safe to call on
 * every invoice open — it performs no write when nothing is wrong.
 */
export async function reconcileInvoiceIfNeeded(
  invoice: ReconcilableInvoice | null | undefined,
  clinicId: string | null | undefined,
  source = 'auto',
  options: { force?: boolean } = {}
): Promise<ReconcileResult> {
  if (!clinicId || invoice?.clinic_id !== clinicId) return { reconciled: false, reason: 'error' };
  if (!invoice?.id) return { reconciled: false, reason: 'not_needed' };
  if (isFinalizedInvoice(invoice)) return { reconciled: false, reason: 'not_needed' };

  const reason = needsReconcile(invoice);
  if (!reason && !options.force) return { reconciled: false, reason: 'not_needed' };

  const originalTotal = round2(num(invoice.total_amount));
  const paid = round2(num(invoice.paid_amount));
  const originalTaxable = round2(num(invoice.taxable_amount) || num(invoice.subtotal));
  const originalTax = round2(num(invoice.tax_amount));

  // The total we should store: snap down to the collected amount when it clears
  // the invoice within tolerance, otherwise keep the invoice total as-is.
  const snappedTotal = snapTotalToPaid(originalTotal, paid);
  const recalc = applyReverseGstFromBlend(originalTaxable, originalTax, snappedTotal);
  const finalBalance = Math.max(round2(snappedTotal - paid), 0);
  const paymentStatus = finalBalance <= 0 ? 'paid' : paid > 0 ? 'partially_paid' : 'pending';

  const noChange =
    snappedTotal === originalTotal && paidStatus(invoice.payment_status) === (paymentStatus === 'paid');
  if (noChange && !options.force) return { reconciled: false, reason: 'not_needed' };

  const { data: updated, error } = await supabase
    .from('invoices')
    .update({
      total_amount: snappedTotal,
      taxable_amount: recalc.taxableAmount,
      tax_amount: recalc.taxAmount,
      cgst_total: recalc.cgst,
      sgst_total: recalc.sgst,
      igst_total: recalc.igst,
      payment_status: paymentStatus,
    })
    .eq('id', invoice.id).eq('clinic_id', clinicId).select('id').maybeSingle();

  if (error || !updated) {
    console.warn('[reconcileInvoice] update failed (non-blocking):', error?.message || 'Invoice not in selected clinic');
    return { reconciled: false, reason: 'error' };
  }

  await logSettlementAudit({
    clinicId: invoice.clinic_id ?? null,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoice_number ?? null,
    patientId: invoice.patient_id ?? null,
    action: 'status_update',
    source: `auto_reconcile:${source}`,
    originalTotal,
    originalTaxable,
    originalTax,
    originalDiscount: round2(num(invoice.discount_amount)),
    previouslyPaid: paid,
    collectedAmount: 0,
    settleAmount: snappedTotal,
    recalc,
    snappedTotal,
    finalPaid: paid,
    finalBalance,
    paymentStatus,
    metadata: { reconcile_reason: reason ?? 'forced', forced: !!options.force },
  });

  return { reconciled: true, reason: reason ?? undefined, snappedTotal, finalBalance, paymentStatus };
}

/** Fetches an invoice by id and reconciles it if needed. */
export async function reconcileInvoiceById(
  invoiceId: string,
  clinicId: string | null | undefined,
  source = 'manual',
  options: { force?: boolean } = {}
): Promise<ReconcileResult> {
  if (!clinicId) return { reconciled: false, reason: 'error' };
  const { data, error } = await supabase
    .from('invoices')
    .select(
      'id, invoice_number, clinic_id, patient_id, total_amount, paid_amount, taxable_amount, subtotal, tax_amount, discount_amount, payment_status, status'
    )
    .eq('id', invoiceId).eq('clinic_id', clinicId)
    .maybeSingle();

  if (error || !data) return { reconciled: false, reason: 'error' };
  return reconcileInvoiceIfNeeded(data as ReconcilableInvoice, clinicId, source, options);
}
