/**
 * Settlement / payment audit trail.
 *
 * Every write path that changes an invoice total or paid amount records a row in
 * `invoice_settlement_audit` so a reconciliation (e.g. "₹8,000 collected against a
 * ₹8,378 invoice") can be traced end-to-end: original totals in, GST/discount
 * recalculation inputs, snapped outputs, and the resulting balance.
 *
 * Logging is best-effort and never blocks or fails a payment.
 */
import { supabase } from '@/integrations/supabase/client';
import { SETTLEMENT_TOLERANCE } from './applyReverseGst';

export type SettlementAuditAction =
  | 'settle_override'
  | 'payment_recorded'
  | 'invoice_created'
  | 'supplementary_payment'
  | 'status_update';

export interface SettlementAuditEntry {
  clinicId?: string | null;
  invoiceId?: string | null;
  invoiceNumber?: string | null;
  patientId?: string | null;
  action: SettlementAuditAction;
  /** Screen/component that triggered the write, e.g. 'pos_modal' */
  source: string;

  /** Original invoice figures before any override */
  originalTotal?: number;
  originalTaxable?: number;
  originalTax?: number;
  originalDiscount?: number;
  previouslyPaid?: number;

  /** Inputs */
  collectedAmount?: number;
  /** The "final amount" the cashier settled at, when overridden */
  settleAmount?: number | null;

  /** Reverse-GST recalculation outputs */
  recalc?: {
    taxableAmount?: number;
    taxAmount?: number;
    cgst?: number;
    sgst?: number;
    igst?: number;
    reverseDiscount?: number;
    total?: number;
  } | null;

  /** Persisted results */
  snappedTotal?: number;
  finalPaid?: number;
  finalBalance?: number;
  paymentStatus?: string;
  paymentMethods?: unknown;
  metadata?: Record<string, unknown>;
}

const num = (v: unknown) =>
  v === undefined || v === null || Number.isNaN(Number(v)) ? null : Math.round(Number(v) * 100) / 100;

export async function logSettlementAudit(entry: SettlementAuditEntry): Promise<void> {
  try {
    const { data: auth } = await supabase.auth.getUser();

    const originalTotal = num(entry.originalTotal);
    const snappedTotal = num(entry.snappedTotal);
    const finalPaid = num(entry.finalPaid ?? entry.collectedAmount);
    const finalBalance =
      entry.finalBalance !== undefined
        ? num(entry.finalBalance)
        : snappedTotal !== null && finalPaid !== null
        ? num(Math.max(snappedTotal - finalPaid, 0))
        : null;

    const toleranceApplied =
      originalTotal !== null &&
      snappedTotal !== null &&
      Math.abs(originalTotal - snappedTotal) > 0 &&
      Math.abs(originalTotal - snappedTotal) <= SETTLEMENT_TOLERANCE;

    await supabase.from('invoice_settlement_audit' as any).insert([
      {
        clinic_id: entry.clinicId || null,
        invoice_id: entry.invoiceId || null,
        invoice_number: entry.invoiceNumber || null,
        patient_id: entry.patientId || null,
        action: entry.action,
        source: entry.source,
        original_total: originalTotal,
        original_taxable: num(entry.originalTaxable),
        original_tax: num(entry.originalTax),
        original_discount: num(entry.originalDiscount),
        previously_paid: num(entry.previouslyPaid) ?? 0,
        collected_amount: num(entry.collectedAmount) ?? 0,
        settle_amount: num(entry.settleAmount),
        recalc_taxable: num(entry.recalc?.taxableAmount),
        recalc_tax: num(entry.recalc?.taxAmount),
        recalc_cgst: num(entry.recalc?.cgst),
        recalc_sgst: num(entry.recalc?.sgst),
        recalc_igst: num(entry.recalc?.igst),
        reverse_discount: num(entry.recalc?.reverseDiscount),
        snapped_total: snappedTotal,
        final_paid: finalPaid,
        final_balance: finalBalance,
        payment_status: entry.paymentStatus || null,
        tolerance_applied: toleranceApplied,
        payment_methods: (entry.paymentMethods as any) ?? [],
        metadata: (entry.metadata as any) ?? {},
        performed_by: auth?.user?.id || null,
      },
    ] as any);
  } catch (err) {
    console.warn('[settlementAudit] failed to record audit entry (non-blocking):', err);
  }
}
