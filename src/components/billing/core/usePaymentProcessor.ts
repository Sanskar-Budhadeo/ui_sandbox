/**
 * Unified Payment Processor Hook
 * Manages split payments, promo code validation, and recording payments to DB.
 */
import { useState, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { PaymentSplit, PaymentMethod, PromoCode, InvoiceTotals, InvoiceItemInsertPayload } from './types';
import { deductInvoiceStock } from './deductInvoiceStock';
import { normalizeInvoiceItems, zeroPricedItemNames } from '@/components/billing/invoice/normalizeInvoiceItems';
import { isSettled, snapTotalToPaid } from '@/components/billing/applyReverseGst';
import { logSettlementAudit } from '@/components/billing/settlementAudit';
import { createDualGstinInvoices } from '@/lib/billing/dualGstinBilling';
import { isFinalizedInvoice } from '@/lib/billing/invoiceSettlement';


// ─── Standalone utility: update invoice payment status ─────────
export async function updateInvoicePaymentStatus(
  invoiceId: string,
  totalAmount: number,
  newPaidAmount: number,
  options?: { clinicId?: string; invoiceNumber?: string; performedBy?: string },
) {
  // Snap the stored total down to the collected amount when the shortfall is
  // pure GST rounding drift, so `balance_amount` resolves to exactly ₹0.
  const storedTotal = snapTotalToPaid(totalAmount, newPaidAmount);
  const balance = Math.max(storedTotal - newPaidAmount, 0);
  let paymentStatus: string;
  if (newPaidAmount <= 0) paymentStatus = 'unpaid';
  else if (isSettled(storedTotal, newPaidAmount)) paymentStatus = 'paid';
  else paymentStatus = 'partially_paid';

  const { error } = await supabase
    .from('invoices')
    .update({
      total_amount: storedTotal,
      paid_amount: newPaidAmount,
      payment_status: paymentStatus,
      status: paymentStatus === 'paid' ? 'paid' : paymentStatus === 'unpaid' ? 'pending' : 'pending',
    } as any)
    .eq('id', invoiceId);

  if (error) throw error;

  void logSettlementAudit({
    clinicId: options?.clinicId,
    invoiceId,
    invoiceNumber: options?.invoiceNumber,
    action: 'status_update',
    source: 'update_invoice_payment_status',
    originalTotal: totalAmount,
    collectedAmount: newPaidAmount,
    snappedTotal: storedTotal,
    finalPaid: newPaidAmount,
    finalBalance: balance,
    paymentStatus,
  });

  // Auto-deduct stock when transitioning to 'paid'
  if (paymentStatus === 'paid' && options?.clinicId) {
    try {
      await deductInvoiceStock(invoiceId, options.clinicId, options.invoiceNumber, options.performedBy);
    } catch (err) {
      console.error('[updateInvoicePaymentStatus] Stock deduction error (non-blocking):', err);
    }
  }

  return { paymentStatus, balance, newPaidAmount };
}

/**
 * Synthesises a single billable line from the invoice header totals. Used only
 * as a last resort so a settled invoice can never be stored (or printed) with
 * zero line items and a blank description.
 */
export function buildFallbackInvoiceItem(
  invoiceId: string,
  totals: InvoiceTotals,
  notes?: string | null,
): InvoiceItemInsertPayload {
  const taxable = totals.taxableAmount || Math.max(totals.total - (totals.taxAmount || 0), 0);
  return {
    invoice_id: invoiceId,
    item_type: 'service',
    item_name: 'Consultation & services rendered',
    item_description: notes || 'Billed as per visit; itemised breakdown not recorded',
    quantity: 1,
    unit_price: taxable,
    discount_percent: 0,
    discount_amount: 0,
    tax_percent: taxable > 0 ? Math.round(((totals.taxAmount || 0) / taxable) * 10000) / 100 : 0,
    tax_amount: totals.taxAmount || 0,
    cgst_amount: totals.cgst || 0,
    sgst_amount: totals.sgst || 0,
    igst_amount: totals.igst || 0,
    total_amount: totals.total,
  };
}



export interface UsePaymentProcessorOptions {
  /** Total amount due (after discounts + tax) */
  totalAmount: number;
  /** For supplementary payments: amount already paid */
  previouslyPaid?: number;
  /** Explicit amount due now override (e.g. from reverse-GST or order total) */
  amountDueNow?: number;
  /**
   * Base amount a promo code is calculated against (usually the item subtotal).
   * When provided, the applied promo discount is subtracted from the amount due
   * so the collected amount actually reflects the promotion.
   */
  promoDiscountBase?: number;
}

export function usePaymentProcessor({ totalAmount, previouslyPaid = 0, amountDueNow: explicitAmountDue, promoDiscountBase }: UsePaymentProcessorOptions) {
  const [payments, setPayments] = useState<PaymentSplit[]>([{ method: 'card', amount: 0 }]);
  const [allowPartialPayment, setAllowPartialPayment] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoCodeApplied, setPromoCodeApplied] = useState<PromoCode | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [processing, setProcessing] = useState(false);

  const promoDiscount = (() => {
    if (!promoCodeApplied || promoDiscountBase === undefined) return 0;
    if (promoCodeApplied.discount_type === 'percentage') {
      const disc = promoDiscountBase * (promoCodeApplied.discount_value / 100);
      return promoCodeApplied.max_discount ? Math.min(disc, promoCodeApplied.max_discount) : disc;
    }
    return Math.min(promoCodeApplied.discount_value, promoDiscountBase);
  })();

  const amountDueNow = explicitAmountDue !== undefined
    ? Math.max(explicitAmountDue - promoDiscount, 0)
    : Math.max(totalAmount - promoDiscount - previouslyPaid, 0);
  const paidAmount = payments.reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(amountDueNow - paidAmount, 0);

  // ─── Payment split management ────────────────────────────────
  // Splits are always clamped against the live remaining balance so two methods
  // can never each carry the full bill and over-collect the invoice.
  const addPaymentMethod = useCallback((method: PaymentMethod) => {
    setPayments(prev => {
      if (prev.find(p => p.method === method)) return prev;
      const alreadyEntered = prev.reduce((s, p) => s + p.amount, 0);
      // Prefill whatever is still unallocated; if the earlier splits already cover
      // the bill the new line starts at 0 and typing into it pulls the amount back
      // from the other splits (see updatePaymentAmount).
      const stillDue = Math.max(amountDueNow - alreadyEntered, 0);
      return [...prev, { method, amount: Number(stillDue.toFixed(2)) }];

    });
  }, [amountDueNow]);

  const updatePaymentAmount = useCallback((method: string, amount: number) => {
    setPayments(prev => {
      const target = Math.min(Math.max(0, amount), amountDueNow);

      // If there are exactly 2 payment methods, auto-balance the other one directly
      if (prev.length === 2) {
        const complement = Math.max(0, Number((amountDueNow - target).toFixed(2)));
        return prev.map(p =>
          p.method === method
            ? { ...p, amount: Number(target.toFixed(2)) }
            : { ...p, amount: complement }
        );
      }

      // If more than 2 methods, honour the typed line and absorb overflow from other splits
      const next = prev.map(p => (p.method === method ? { ...p, amount: Number(target.toFixed(2)) } : { ...p }));

      let overflow = next.reduce((s, p) => s + p.amount, 0) - amountDueNow;
      if (overflow > 0.001) {
        for (let i = next.length - 1; i >= 0 && overflow > 0.001; i--) {
          if (next[i].method === method) continue;
          const reduce = Math.min(next[i].amount, overflow);
          next[i].amount = Number((next[i].amount - reduce).toFixed(2));
          overflow -= reduce;
        }
      }
      return next;
    });
  }, [amountDueNow]);


  const removePaymentMethod = useCallback((method: string) => {
    setPayments(prev => prev.length > 1 ? prev.filter(p => p.method !== method) : prev);
  }, []);

  /** Stores the gateway / transaction reference against a payment split so it is
   * saved on the payment row and shown in the invoice's payment history. */
  const updatePaymentReference = useCallback((method: string, reference: string) => {
    setPayments(prev => prev.map(p => (p.method === method ? { ...p, reference } : p)));
  }, []);


  const setInitialAmount = useCallback((amount: number) => {
    setPayments([{ method: 'card', amount }]);
  }, []);

  // ─── Promo code validation ───────────────────────────────────
  const validatePromoCode = useCallback(async (subtotal: number): Promise<boolean> => {
    if (!promoCodeInput.trim()) return false;
    setValidatingPromo(true);
    try {
      const { data: promo, error } = await supabase
        .from('promo_codes')
        .select('*')
        .eq('code', promoCodeInput.toUpperCase().trim())
        .eq('is_active', true)
        .single();

      if (error || !promo) return false;
      if (promo.valid_until && new Date(promo.valid_until) < new Date()) return false;
      if (promo.min_purchase && subtotal < Number(promo.min_purchase)) return false;
      if (promo.usage_limit && promo.used_count >= promo.usage_limit) return false;

      setPromoCodeApplied({
        id: promo.id,
        code: promo.code,
        discount_type: promo.discount_type as 'percentage' | 'flat',
        discount_value: Number(promo.discount_value),
        max_discount: promo.max_discount ? Number(promo.max_discount) : undefined,
        min_purchase: promo.min_purchase ? Number(promo.min_purchase) : undefined,
        used_count: promo.used_count,
      });
      return true;
    } catch {
      return false;
    } finally {
      setValidatingPromo(false);
    }
  }, [promoCodeInput]);

  const clearPromoCode = useCallback(() => {
    setPromoCodeApplied(null);
    setPromoCodeInput('');
  }, []);

  // ─── Promo discount calculation ──────────────────────────────
  const calculatePromoDiscount = useCallback((subtotal: number): number => {
    if (!promoCodeApplied) return 0;
    if (promoCodeApplied.discount_type === 'percentage') {
      const disc = subtotal * (promoCodeApplied.discount_value / 100);
      return promoCodeApplied.max_discount ? Math.min(disc, promoCodeApplied.max_discount) : disc;
    }
    return Math.min(promoCodeApplied.discount_value, subtotal);
  }, [promoCodeApplied]);

  // ─── Record payments to DB ───────────────────────────────────
  const recordPayments = useCallback(async (
    clinicId: string,
    invoiceId: string,
    patientId?: string,
  ) => {
    if (!clinicId) throw new Error('Select a clinic');
    const activePays = payments.filter(p => p.amount > 0);
    if (activePays.some(p => !['cash', 'card', 'upi', 'bank_transfer'].includes(p.method))) {
      throw new Error('Use cash, card, UPI or bank transfer for balance collection');
    }
    const { error } = await supabase.rpc('collect_invoice_payment', {
      _invoice_id: invoiceId, _collection_id: crypto.randomUUID(),
      _payments: activePays.map(p => ({ method: p.method, amount: Number(p.amount.toFixed(2)), reference: p.reference || null })),
    });
    if (error) throw error;

    // Increment promo code usage
    if (promoCodeApplied) {
      await supabase
        .from('promo_codes')
        .update({ used_count: promoCodeApplied.used_count + 1 })
        .eq('id', promoCodeApplied.id);
    }
  }, [payments, promoCodeApplied]);

  // ─── Create new invoice + items + payments ───────────────────
  const createInvoiceWithPayment = useCallback(async (params: {
    clinicId: string;
    patientId: string;
    doctorId?: string | null;
    branchId?: string | null;
    tokenId?: string | null;
    invoiceType?: string;
    totals: InvoiceTotals;
    discountPercent: number;
    notes?: string;
    createdBy?: string;
    caseSheetId?: string | null;
    therapistId?: string | null;
    referralSourceId?: string | null;
    itemPayloads: InvoiceItemInsertPayload[];
    invoiceDate?: string;
    sessionId?: string;
    customerStateCode?: string | null;
    couponId?: string | null;
    couponDiscountAmount?: number;
    invoiceSeriesId?: string | null;
    voucherId?: string | null;
    sendEmail?: boolean;
    sendSms?: boolean;
    useDualGstin?: boolean;
    paymentSplits?: PaymentSplit[];
  }) => {
    const {
      clinicId, patientId, doctorId, branchId, tokenId,
      invoiceType, totals, discountPercent, notes, createdBy,
      caseSheetId, therapistId, referralSourceId, itemPayloads, invoiceDate, sessionId,
      customerStateCode, couponId, couponDiscountAmount, invoiceSeriesId, sendEmail, sendSms, voucherId,
      useDualGstin,
    } = params;

    const checkoutPayments = params.paymentSplits ?? payments;
    const actualPaid = checkoutPayments.reduce((sum, payment) => sum + payment.amount, 0);
    const storedTotal = snapTotalToPaid(totals.total, actualPaid);
    let invoiceStatus = isSettled(storedTotal, actualPaid) && actualPaid > 0
      ? 'paid'
      : actualPaid > 0 ? 'partially_paid' : 'unpaid';

    setProcessing(true);
    try {
      const sanitizeUuid = (val: any): string | null => {
        if (!val) return null;
        const str = String(val).trim();
        if (!str || str === 'all' || str === 'none' || str === 'null' || str === 'undefined') return null;
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(str) ? str : null;
      };

      const cleanDoctorId = sanitizeUuid(doctorId);
      const cleanBranchId = sanitizeUuid(branchId);
      const cleanTokenId = sanitizeUuid(tokenId) || (tokenId ? String(tokenId) : null);

      // Build insert payload — omit case_sheet_id when null so a stale
      // PostgREST schema cache doesn't reject the whole insert.
      const invoicePayload: Record<string, any> = {
        clinic_id: sanitizeUuid(clinicId) || clinicId,
        patient_id: sanitizeUuid(patientId) || patientId,
        doctor_id: cleanDoctorId,
        branch_id: cleanBranchId,
        token_id: cleanTokenId,
        invoice_type: invoiceType || 'mixed',
        subtotal: totals.subtotal,
        taxable_amount: totals.taxableAmount,
        discount_amount: totals.totalDiscount + (totals.postTaxDiscount || 0),
        discount_percent: discountPercent,
        tax_amount: totals.taxAmount,
        cgst_total: totals.cgst,
        sgst_total: totals.sgst,
        igst_total: totals.igst,
        is_interstate: totals.isInterstate,
        customer_state_code: customerStateCode || null,
        tax_percent: 0,
        total_amount: storedTotal,
        paid_amount: actualPaid,
        status: invoiceStatus,
        payment_status: invoiceStatus,
        notes: notes || null,
        created_by: sanitizeUuid(createdBy) || createdBy || null,
        invoice_number: '',
        promo_code_id: sanitizeUuid(promoCodeApplied?.id),
        therapist_id: sanitizeUuid(therapistId),
        referral_source_id: sanitizeUuid(referralSourceId),
        session_id: sanitizeUuid(sessionId),
        coupon_id: sanitizeUuid(couponId),
        coupon_discount_amount: couponDiscountAmount || 0,
        invoice_series_id: sanitizeUuid(invoiceSeriesId),
        ...(typeof sendEmail === 'boolean' ? { send_email: sendEmail } : {}),
        ...(typeof sendSms === 'boolean' ? { send_sms: sendSms } : {}),
        ...(invoiceDate ? { invoice_date: invoiceDate, created_at: `${invoiceDate}T00:00:00`, is_backdated: true } : {}),
      };
      const cleanCaseSheetId = sanitizeUuid(caseSheetId);
      if (cleanCaseSheetId) invoicePayload.case_sheet_id = cleanCaseSheetId;

      // If a custom invoice series was selected, fetch next number from RPC
      if (invoiceSeriesId) {
        const { data: nextNum, error: numErr } = await supabase.rpc('next_invoice_number', { _series_id: invoiceSeriesId });
        if (!numErr && nextNum) {
          invoicePayload.invoice_number = nextNum as string;
        }
      }

      // Build items BEFORE writing anything: everything (header + lines +
      // payments) is written by one atomic RPC, so a failure here can no longer
      // leave a header-only invoice behind that the cashier then re-creates.
      const normalized = await normalizeInvoiceItems(itemPayloads, clinicId);
      const stillZero = zeroPricedItemNames(normalized);
      if (stillZero.length > 0) {
        throw new Error(
          `Cannot create invoice: no price found for ${stillZero.join(', ')}. Set a price for the service and try again.`,
        );
      }
      let finalPayloads: any[] = normalized.map(p => {
        const { invoice_id: _ignored, ...rest } = p as any;
        return rest;
      });

      // Never bill a service that this visit already redeemed from a package.
      // (Catalog price-fill used to turn a ₹0 package line into a full taxed bill.)
      if (tokenId) {
        const { data: usage } = await (supabase as any)
          .from('package_session_usage')
          .select('procedure_id, procedure_name')
          .eq('appointment_id', tokenId);
        if (usage && usage.length > 0) {
          const ids = new Set(usage.map((u: any) => u.procedure_id).filter(Boolean));
          const names = new Set(usage.map((u: any) => String(u.procedure_name || '').trim().toLowerCase()));
          const before = finalPayloads.length;
          finalPayloads = finalPayloads.filter((it: any) => {
            if (it.item_type && it.item_type !== 'service' && it.item_type !== 'procedure') return true;
            const nm = String(it.item_name || '').trim().toLowerCase();
            return !(ids.has(it.item_id) || names.has(nm));
          });
          if (finalPayloads.length === 0 && before > 0) {
            throw new Error('This visit is already covered by the patient\'s package. No new bill is needed.');
          }
          if (finalPayloads.length < before) {
            throw new Error('A service on this bill is already covered by the patient\'s package. Remove it and bill only the extra items.');
          }
        }
      }
      if (finalPayloads.length === 0 && totals.total > 0) {
        // Never persist a header-only invoice: it renders as "No line items on
        // this invoice" with a blank description even though money was taken.
        const { invoice_id: _drop, ...fallback } = buildFallbackInvoiceItem('', totals, notes) as any;
        finalPayloads.push(fallback);
      }

      const activePays = checkoutPayments.filter(p => p.amount > 0);
      const paymentPayloads = actualPaid > 0
        ? activePays.map(p => ({
            amount: Number(p.amount.toFixed(2)),
            payment_method: p.method,
            ...(p.method === 'voucher' ? { voucher_id: voucherId || null } : {}),
            payment_reference: p.reference || null,
            status: 'completed',
            received_by: createdBy || null,
            ...(invoiceDate ? { payment_date: invoiceDate } : {}),
          }))
        : [];

      const hasPharmacyItem = finalPayloads.some((it: any) =>
        ['product', 'medicine', 'consumable'].includes(String(it.item_type || '').toLowerCase())
      );
      // The server resolves the saved seller configuration. Same-entity bills
      // still use the benefits transaction; item presence never selects the legacy engine.
      let dualResult: Awaited<ReturnType<typeof createDualGstinInvoices>> | undefined;
      let rpcInvoice: any;
      let invErr: { message?: string; code?: string } | null = null;
      if (useDualGstin || hasPharmacyItem) {
        dualResult = await createDualGstinInvoices({
          clinicId, patientId, items: finalPayloads, payments: paymentPayloads,
          invoicePayload,
        });
        rpcInvoice = dualResult.mode === 'split'
          ? dualResult.clinical_invoice : dualResult.invoice;
        if (!rpcInvoice?.id || !dualResult.status) {
          // Never create another invoice after an uncertain checkout outcome.
          throw new Error('Billing result could not be confirmed. Refresh the invoice list before trying again.');
        }
        invoiceStatus = dualResult.status as typeof invoiceStatus;
      } else {
        const result = await supabase.rpc('create_clinic_invoice_with_benefits', {
          _invoice: invoicePayload as any,
          _items: finalPayloads as any,
          _payments: paymentPayloads as any,
        });
        rpcInvoice = result.data;
        invErr = result.error;
      }

      if (invErr) {
        console.error('[createInvoiceWithPayment] Atomic invoice creation failed:', invErr);
        throw new Error(`Invoice creation failed: ${invErr.message || invErr.code || 'Unknown DB error'}`);
      }
      const invoice = rpcInvoice as any;

      // Ensure invoice header totals, status and paid amount are synchronized
      if (!dualResult && invoice?.id && actualPaid > 0 && Number(invoice.paid_amount || 0) !== actualPaid) {
        await supabase
          .from('invoices')
          .update({
            total_amount: storedTotal,
            paid_amount: actualPaid,
            status: invoiceStatus,
            payment_status: invoiceStatus,
          })
          .eq('id', invoice.id).eq('clinic_id', clinicId);
        invoice.paid_amount = actualPaid;
        invoice.total_amount = storedTotal;
        invoice.status = invoiceStatus;
        invoice.payment_status = invoiceStatus;
      }

      if (actualPaid > 0 && promoCodeApplied) {
        await supabase
          .from('promo_codes')
          .update({ used_count: promoCodeApplied.used_count + 1 })
          .eq('id', promoCodeApplied.id);
      }


      // Auto-deduct stock if fully paid at creation
      if (invoice.status === 'paid' || (!dualResult && invoiceStatus === 'paid')) {
        try {
          await deductInvoiceStock(invoice.id, clinicId, invoice.invoice_number, createdBy);
        } catch (err) {
          console.error('[createInvoiceWithPayment] Stock deduction error (non-blocking):', err);
        }
      }

      if (dualResult?.pharmacy_invoice?.status === 'paid') {
        const pharmacy = dualResult.pharmacy_invoice;
        try {
          await deductInvoiceStock(pharmacy.id, clinicId, pharmacy.invoice_number, createdBy);
        } catch (err) {
          console.error('[createInvoiceWithPayment] Pharmacy stock deduction error (non-blocking):', err);
        }
      }

      void logSettlementAudit({
        clinicId,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoice_number,
        patientId,
        action: 'invoice_created',
        source: 'payment_processor_create_invoice',
        originalTotal: totals.total,
        originalTaxable: totals.subtotal,
        originalTax: totals.taxAmount,
        originalDiscount: totals.totalDiscount + (totals.postTaxDiscount || 0),
        previouslyPaid: 0,
        collectedAmount: actualPaid,
        settleAmount: totals.total !== storedTotal ? storedTotal : null,
        recalc: {
          taxableAmount: totals.subtotal,
          taxAmount: totals.taxAmount,
          cgst: totals.cgst,
          sgst: totals.sgst,
          igst: totals.igst,
          total: totals.total,
        },
        snappedTotal: storedTotal,
        finalPaid: actualPaid,
        paymentStatus: invoiceStatus,
        paymentMethods: payments,
      });

      return { invoice, status: invoiceStatus, pharmacyInvoice: dualResult?.pharmacy_invoice, dualResult };
    } finally {
      setProcessing(false);
    }
  }, [paidAmount, payments, promoCodeApplied]);

  // ─── Update existing invoice + record supplementary payment ──
  const recordSupplementaryPayment = useCallback(async (params: {
    clinicId: string;
    existingInvoiceId: string;
    totals: InvoiceTotals;
    discountPercent: number;
    newItemPayloads?: InvoiceItemInsertPayload[];
    /**
     * Final amount typed by the cashier. When provided, the invoice total is
     * persisted at exactly this value (no tolerance guessing) so the balance
     * resolves to ₹0 once the cumulative collection reaches it.
     */
    settleTotal?: number | null;
  }) => {
    const { clinicId, existingInvoiceId, totals, newItemPayloads, settleTotal } = params;
    if (!clinicId) throw new Error('Select a clinic');
    const activePayments = payments.filter(p => p.amount > 0);
    if (activePayments.some(p => !['cash', 'card', 'upi', 'bank_transfer'].includes(p.method))) throw new Error('Use cash, card, UPI or bank transfer for balance collection');
    const { data: ownedInvoice, error: ownershipError } = await supabase.from('invoices').select('*').eq('id', existingInvoiceId).eq('clinic_id', clinicId).maybeSingle();
    if (ownershipError || !ownedInvoice) throw new Error('Invoice not available in this clinic');
    if (isFinalizedInvoice(ownedInvoice)) throw new Error('This bill is settled. Create a new bill for extras.');
    setProcessing(true);
    try {
      const normalized = newItemPayloads?.length ? await normalizeInvoiceItems(newItemPayloads, clinicId) : [];
      const zeroNames = zeroPricedItemNames(normalized);
      if (zeroNames.length) throw new Error(`Cannot update invoice: no price found for ${zeroNames.join(', ')}.`);
      const previous = Number(ownedInvoice.paid_amount || 0);
      const targetTotal = settleTotal != null ? settleTotal : totals.total;
      const storedTotal = snapTotalToPaid(targetTotal, previous + paidAmount);
      const candidatePatch: Record<string, number> = {
        total_amount: storedTotal, taxable_amount: totals.taxableAmount,
        tax_amount: totals.taxAmount, cgst_total: totals.cgst, sgst_total: totals.sgst, igst_total: totals.igst,
        discount_amount: totals.totalDiscount + (totals.postTaxDiscount || 0),
      };
      const patch = Object.fromEntries(Object.entries(candidatePatch)
        .filter(([field, value]) => Number.isFinite(value) && Number(value.toFixed(2)) !== Number((ownedInvoice as any)[field] || 0))
        .map(([field, value]) => [field, Number(value.toFixed(2))]));
      const { data, error } = await supabase.rpc('collect_invoice_with_items', {
        _invoice_id: existingInvoiceId, _collection_id: crypto.randomUUID(),
        _payments: activePayments.map(p => ({ method: p.method, amount: Number(p.amount.toFixed(2)), reference: p.reference || null })),
        _invoice_patch: patch, _items: normalized as any,
      });
      if (error) throw error;
      const saved = data as any;
      if (!saved || saved.paid_amount == null || saved.total_amount == null) throw new Error('Payment result could not be confirmed. Refresh the invoice before trying again.');
      const newTotalPaid = Number(saved.paid_amount);
      const savedTotal = Number(saved.total_amount);
      const invoiceStatus = saved.status || (newTotalPaid >= savedTotal ? 'paid' : 'partially_paid');
      if ((saved.invoice_status || invoiceStatus) === 'paid') {
        try { await deductInvoiceStock(existingInvoiceId, clinicId); }
        catch (err) { console.error('[recordSupplementaryPayment] Stock deduction failed:', err); }
      }
      void logSettlementAudit({ clinicId, invoiceId: existingInvoiceId, action: 'supplementary_payment',
        source: 'payment_processor_supplementary', originalTotal: Number(ownedInvoice.total_amount),
        previouslyPaid: previous, collectedAmount: paidAmount, snappedTotal: savedTotal, finalPaid: newTotalPaid,
        finalBalance: Math.max(savedTotal - newTotalPaid, 0), paymentStatus: invoiceStatus, paymentMethods: payments });
      return { status: invoiceStatus, newTotalPaid, balance: Math.max(savedTotal - newTotalPaid, 0) };
    } finally { setProcessing(false); }
  }, [paidAmount, payments]);

  // ─── Validation ──────────────────────────────────────────────
  const canSubmit = useMemo(() => {
    if (processing) return false;
    if (remaining > 0.01 && !allowPartialPayment) return false;
    return true;
  }, [processing, remaining, allowPartialPayment]);

  return {
    // State
    payments,
    allowPartialPayment,
    promoCodeInput,
    promoCodeApplied,
    validatingPromo,
    processing,

    // Computed
    amountDueNow,
    promoDiscount,
    paidAmount,
    remaining,
    canSubmit,

    // Actions
    addPaymentMethod,
    updatePaymentAmount,
    removePaymentMethod,
    updatePaymentReference,

    setAllowPartialPayment,
    setInitialAmount,
    setPromoCodeInput,
    validatePromoCode,
    clearPromoCode,
    calculatePromoDiscount,

    // DB operations
    recordPayments,
    createInvoiceWithPayment,
    recordSupplementaryPayment,
    updateInvoicePaymentStatus,
  };
}
