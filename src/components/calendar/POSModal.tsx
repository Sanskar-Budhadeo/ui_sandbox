import { useClinic } from '@/hooks/useClinic';
import { BillingQuickItemPicker } from '@/components/billing/core/BillingQuickItemPicker';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { X, CheckCircle, Printer, Loader2, Eye, Send, Mail, MessageCircle, Download, Layers, Plus, Package } from 'lucide-react';
import { SchedulerAppointment, AppointmentService } from './types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { backfillServicePrices, resolveServicePrice, backfillConsumablePrices, resolveProductOrMedicinePrice } from '@/components/billing/invoice/resolveServicePrice';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useClinicSettings } from '@/hooks/useClinicSettings';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { InvoiceViewDialog } from './InvoiceViewDialog';
import { useAppointmentIntegration } from '@/hooks/useAppointmentIntegration';
import { PaymentCollector, usePaymentProcessor, UnifiedItemPicker } from '@/components/billing/core';
import { useCatalogSearch } from '@/components/billing/core/useCatalogSearch';
import type { PaymentMethod, BillingItemType } from '@/components/billing/core';
import { TipBlock, type TipDistributionItem } from '@/components/billing/TipBlock';
import { CheckoutOptionsBlock } from '@/components/billing/CheckoutOptionsBlock';
import { FinalAmountField } from '@/components/billing/FinalAmountField';
import { applyReverseGst } from '@/components/billing/applyReverseGst';
import { needsReconcile, reconcileInvoiceIfNeeded } from '@/components/billing/reconcileInvoice';
import { useActivePatientMembership } from '@/hooks/useActivePatientMembership';
import { recordMembershipUsage, computePointsEarned } from '@/components/billing/core/membershipRules';
import { useInvoiceDocument } from '@/components/billing/invoice/useInvoiceDocument';
import { printInvoice, downloadInvoicePdf } from '@/components/billing/invoice/invoiceOutput';
import { printBill, downloadBillPdf } from '@/components/billing/nonGst/billOutput';
import { useBillingSettings } from '@/components/billing/nonGst/useBillingSettings';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import { PriceEditPopover, useBillPriceEditor } from '@/components/billing/PriceEditPopover';
import { sessionInstallmentDue } from '@/components/calendar/utils/installmentDue';
import { buildDocumentFilename } from '@/lib/reports/documentNaming';
import { isFinalizedInvoice, preserveCheckoutBill } from '@/lib/billing/invoiceSettlement';

interface POSModalProps {
  appointment: SchedulerAppointment;
  onClose: () => void;
  onComplete: (appointment: SchedulerAppointment) => void;
}

export const POSModal: React.FC<POSModalProps> = ({ 
  appointment, 
  onClose, 
  onComplete 
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id || null;
  const clinicIdState = clinicId;
  const { settings: clinicSettings, taxPercent, taxName, defaultConsultationPrice, getTaxRate, formatTaxLabel, isNoGst } = useBillingSettings();
  const priceEditor = useBillPriceEditor(clinicId, clinicSettings);
  const { toast } = useToast();
  const { getAppointmentPlanInfo, linkInvoiceToPlanSession } = useAppointmentIntegration();
  const [loadingData, setLoadingData] = useState(true);
  const [services, setServices] = useState<AppointmentService[]>([]);
  // Raw text the cashier is typing into an on-the-fly price box, kept separate
  // from the numeric price so the field never unmounts mid-typing.
  // Invoice language is chosen per bill (defaults to English), never silently inherited from another document.
  const [docLang, setDocLang] = useState<string>('en');
  const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});
  const [consumables, setConsumables] = useState<{ name: string; quantity: number; unitCost: number; totalCost: number }[]>([]);
  // Set once the user manually adds/edits bill lines, so the loader stops overwriting them.
  const billLinesEditedRef = useRef(false);

  const [existingInvoice, setExistingInvoice] = useState<any>(null);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [showItemPicker, setShowItemPicker] = useState(false);

  const catalog = useCatalogSearch({ clinicId: clinicId || '' });
  const { branding } = useClinicBranding(clinicId);
  const { data: activeMembership } = useActivePatientMembership(appointment.patientId, clinicId || '');
  
  // Plan session context
  const [planInfo, setPlanInfo] = useState<{ planName: string; sessionNumber: number; totalSessions: number } | null>(null);
  
  // Discount state (local — not per-item, but order-level)
  const [discountType, setDiscountType] = useState<'none' | 'percentage' | 'flat'>('none');
  const [discountValue, setDiscountValue] = useState(0);
  const [discountEdited, setDiscountEdited] = useState(false);
  // Reverse-GST override: when set, the cashier-typed amount drives the bill
  const [finalAmountOverride, setFinalAmountOverride] = useState<number | null>(null);

  // Tip + Checkout options
  const [tipAmount, setTipAmount] = useState(0);
  const [tipDistribution, setTipDistribution] = useState<TipDistributionItem[]>([]);
  const [sendEmail, setSendEmail] = useState(false);
  const [sendSms, setSendSms] = useState(true);
  const [invoiceNote, setInvoiceNote] = useState('');
  
  // Invoice view state
  const [showInvoice, setShowInvoice] = useState(false);
  const [completedInvoice, setCompletedInvoice] = useState<any>(null);
  
  // Invoice delivery state
  const [showDeliveryDialog, setShowDeliveryDialog] = useState(false);
  const [deliveryChannels, setDeliveryChannels] = useState<string[]>(['whatsapp']);
  const [sendingInvoice, setSendingInvoice] = useState(false);
  
  // Print receipt state
  const [printingReceipt, setPrintingReceipt] = useState(false);

  // Calculate amounts from real service prices
  const serviceAmount = services.reduce((sum, s) => sum + s.price, 0);
  const consumablesCost = consumables.reduce((sum, c) => sum + c.totalCost, 0);
  const subtotal = serviceAmount + consumablesCost;

  // Manual (non-promo) discount — promo is layered in below after processor exists
  const manualDiscount = (() => {
    if (discountType === 'percentage') return subtotal * (discountValue / 100);
    if (discountType === 'flat') return Math.min(discountValue, subtotal);
    return 0;
  })();
  const provisionalAfterDiscount = subtotal - manualDiscount;

  // Tax calculation using per-item category summation (matches buildItemPayloads)
  const { tax, effectiveTaxLabel } = (() => {
    let totalTax = 0;
    services.forEach(s => {
      const isConsultation = s.name?.toLowerCase().includes('consultation') || s.category?.toLowerCase().includes('consultation');
      totalTax += s.price * (getTaxRate(isConsultation ? 'consultation' : 'procedure') / 100);
    });
    consumables.forEach(c => {
      totalTax += c.totalCost * (getTaxRate('product') / 100);
    });
    // Apply manual discount proportionally to tax
    const discountRatio = subtotal > 0 ? provisionalAfterDiscount / subtotal : 1;
    const adjustedTax = totalTax * discountRatio;
    const dominantIsConsultation = services.some(s =>
      s.name?.toLowerCase().includes('consultation') || s.category?.toLowerCase().includes('consultation')
    );
    return { tax: adjustedTax, effectiveTaxLabel: formatTaxLabel(dominantIsConsultation ? 'consultation' : 'procedure') };
  })();
  const provisionalTotal = provisionalAfterDiscount + tax;

  // For existing invoices
  const previouslyPaid = existingInvoice ? Number(existingInvoice.paid_amount) || 0 : 0;

  // KAN-41: a package bill keeps the total it was sold at (tax already inside),
  // and on an EMI plan only the next installment is due — not the whole balance.
  const isPackageInvoice = !!existingInvoice && existingInvoice.invoice_type === 'package';
  const preserveStoredBill = preserveCheckoutBill(!!existingInvoice, billLinesEditedRef.current, discountEdited);
  const [installments, setInstallments] = useState<any[]>([]);
  // Live check: the calendar card can lag behind a package redemption made seconds earlier.
  const [coveredByPackage, setCoveredByPackage] = useState(false);
  useEffect(() => {
    let off = false;
    void (async () => {
      const { data: usage } = await supabase.from('package_session_usage' as any).select('id').eq('appointment_id', appointment.id).limit(1);
      if (off || !usage?.length) return;
      const { data: svcs } = await supabase.from('appointment_services').select('price').eq('appointment_id', appointment.id).gt('price', 0);
      if (!off && !(svcs || []).length) setCoveredByPackage(true);
    })();
    return () => { off = true; };
  }, [appointment.id]);
  useEffect(() => {
    if (!existingInvoice?.id) { setInstallments([]); return; }
    (supabase.from('patient_package_installments' as any)
      .select('id, installment_no, amount, paid_amount, status, due_date, paid_at, updated_at')
      .eq('invoice_id', existingInvoice.id)
      .order('installment_no') as any).then(({ data }: any) => setInstallments(data || []));
  }, [existingInvoice?.id]);
  // KAN-41: every package session collects its installment (overdue ones, or the next one).
  const visitDay = appointment.startTime ? new Date(appointment.startTime).toLocaleDateString('en-CA') : undefined;
  const sessionDue = sessionInstallmentDue(installments, visitDay);
  const nextInstallment = sessionDue.next;
  const installmentDue = nextInstallment ? sessionDue.amount : null;

  // Total before promo code is layered in
  const preTotal = isPackageInvoice || preserveStoredBill
    ? Number(existingInvoice.total_amount) || 0
    : Math.max(provisionalTotal, 0);

  // Reverse-GST overlay: if cashier typed a final amount, redistribute it
  const reverseGst = useMemo(() => {
    if (finalAmountOverride === null || preTotal <= 0) return null;
    const items: Array<{ base: number; taxRate: number }> = [];
    services.forEach((s) => {
      const isConsultation = s.name?.toLowerCase().includes('consultation') || s.category?.toLowerCase().includes('consultation');
      const ratio = subtotal > 0 ? (provisionalAfterDiscount / subtotal) : 1;
      items.push({ base: s.price * ratio, taxRate: getTaxRate(isConsultation ? 'consultation' : 'procedure') });
    });
    consumables.forEach((c) => {
      const ratio = subtotal > 0 ? (provisionalAfterDiscount / subtotal) : 1;
      items.push({ base: c.totalCost * ratio, taxRate: getTaxRate('product') });
    });
    return applyReverseGst(items, finalAmountOverride);
  }, [finalAmountOverride, preTotal, services, consumables, subtotal, provisionalAfterDiscount, getTaxRate]);

  const preDiscountTotal = reverseGst ? reverseGst.total : preTotal;

  // Unified payment processor — it owns the promo state and subtracts the promo
  // discount from the amount due so the collection reflects the promotion.
  const processor = usePaymentProcessor({
    totalAmount: preTotal,
    previouslyPaid,
    amountDueNow: installmentDue !== null
      ? Math.min(installmentDue, Math.max(preDiscountTotal - previouslyPaid, 0))
      : Math.max(preDiscountTotal - previouslyPaid, 0),
    promoDiscountBase: subtotal,
  });

  const promoDiscount = processor.promoDiscount;
  const baseTotal = Math.max(preTotal - promoDiscount, 0);

  const pkgTax = isPackageInvoice || preserveStoredBill ? Number(existingInvoice.tax_amount) || 0 : 0;
  const effectiveTax = reverseGst ? reverseGst.taxAmount : isPackageInvoice || preserveStoredBill ? pkgTax : tax;
  const effectiveCgst = reverseGst ? reverseGst.cgst : isPackageInvoice || preserveStoredBill ? Number(existingInvoice.cgst_total ?? pkgTax / 2) : tax / 2;
  const effectiveSgst = reverseGst ? reverseGst.sgst : isPackageInvoice || preserveStoredBill ? Number(existingInvoice.sgst_total ?? pkgTax / 2) : tax / 2;
  const effectiveTaxable = reverseGst ? reverseGst.taxableAmount : isPackageInvoice || preserveStoredBill ? Number(existingInvoice.taxable_amount ?? preTotal - pkgTax) : provisionalAfterDiscount;
  const effectiveReverseDiscount = reverseGst ? reverseGst.reverseDiscount : 0;
  const effectiveInvoiceDiscount = (isPackageInvoice || preserveStoredBill ? Number(existingInvoice.discount_amount || 0) : manualDiscount) + promoDiscount + effectiveReverseDiscount;
  const total = Math.max(preDiscountTotal - promoDiscount, 0);
  const effectiveAmountDueNow = installmentDue !== null
    ? Math.min(installmentDue, Math.max(total - previouslyPaid, 0))
    : Math.max(total - previouslyPaid, 0);
  // Remaining installments stay on the bill; this collection only covers the next one.
  useEffect(() => {
    if (installmentDue !== null) processor.setAllowPartialPayment(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installmentDue]);

  const effectiveRemaining = Math.max(effectiveAmountDueNow - processor.paidAmount, 0);

  // A settled invoice must never accept another collection — this is what let
  // duplicate invoices be generated on already paid appointments.
  const invoiceOutstanding = existingInvoice
    ? (Number(existingInvoice.total_amount) || 0) - previouslyPaid
    : null;
  // KAN-41/61: once the down payment is in, a package on an EMI plan must
  // read as settled for today whenever no installment has come due yet —
  // the full remaining package price must not block/relabel the visit.
  const nothingDueOnPlanToday = installments.length > 0 && !nextInstallment;
  const isFullyPaid = !!existingInvoice && (
    existingInvoice.status === 'paid' ||
    existingInvoice.payment_status === 'completed' ||
    (invoiceOutstanding !== null && invoiceOutstanding <= 1) ||
    nothingDueOnPlanToday ||
    effectiveAmountDueNow <= 1
  );
  // The header says money was taken but there is no payment row backing it.
  const unverifiedPaid = previouslyPaid > 0 && paymentHistory.length === 0;

  // Lines with no price cannot be billed — the cashier must set a price for this
  // bill first, otherwise invoice creation fails server-side.
  const unpricedServices = loadingData ? [] : services.filter((s) => !(Number(s.price) > 0));
  const needsPricing = unpricedServices.length > 0;
  // Nothing left to collect (zero bill) — the collect action must not be offered.
  const nothingToCollect = !loadingData && !isFullyPaid && total <= 0;

  // Recompute submit eligibility against the reverse-GST adjusted total,
  // otherwise the unified processor still compares to the original (higher) total
  // and disables Collect Payment after a reverse-GST override is typed.
  const canSubmitEffective = !processor.processing && !isFullyPaid &&
    !needsPricing && !nothingToCollect &&
    (effectiveRemaining <= 0.01 || processor.allowPartialPayment);



  // Auto-enable partial payment for package sessions
  useEffect(() => {
    if (planInfo) {
      processor.setAllowPartialPayment(true);
    }
  }, [planInfo]);

  // Initialise the payment amount once the bill is loaded. Re-running this on
  // every total recalculation used to replace the whole split array with a
  // single card line, wiping the cashier's split (issue #30), so it only fires
  // while the splits are still untouched.
  const paymentsTouchedRef = useRef(false);
  useEffect(() => {
    if (loadingData || effectiveAmountDueNow <= 0) return;
    const untouched =
      processor.payments.length === 1 &&
      (processor.payments[0].method === 'card' || processor.payments[0].amount === 0);
    if (paymentsTouchedRef.current && !untouched) return;
    processor.setInitialAmount(effectiveAmountDueNow);
  }, [effectiveAmountDueNow, loadingData]);

  // Fetch services, consumables, and existing invoice
  useEffect(() => {
    const fetchData = async () => {
      // Items the cashier just added by hand must survive a re-render of the
      // parent calendar (which hands over a new `services` array identity).
      if (billLinesEditedRef.current) {
        setLoadingData(false);
        return;
      }
      try {

        const appointmentIds = appointment.mergedIds?.length 
          ? appointment.mergedIds 
          : [appointment.id];

        if (!clinicId) throw new Error('Select a clinic before billing');
        const { data: aptRow, error: aptError } = await supabase.from('appointments')
          .select('clinic_id').eq('id', appointment.id).eq('clinic_id', clinicId).maybeSingle();
        if (aptError || !aptRow) throw new Error('Appointment not found in the selected clinic');
        const aptClinicId = clinicId;

        // Two-Tier Invoice Lookup: Check direct invoice link first, fallback to token_id
        const directInvoiceId = (appointment as any).invoice_id || (appointment as any).invoiceId || appointment.packageDueInvoiceId;
        let invoiceCandidates: any[] = [];

        if (directInvoiceId) {
          const { data: dInv } = await supabase
            .from('invoices')
            .select('*, invoice_items(*)').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
            .eq('id', directInvoiceId)
            .not('status', 'in', '("cancelled","void","refunded")')
            .maybeSingle();
          if (dInv) invoiceCandidates = [dInv];
        }

        if (invoiceCandidates.length === 0) {
          const { data: tokenInvs } = await supabase
            .from('invoices')
            .select('*, invoice_items(*)').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
            .eq('token_id', appointment.id)
            .not('status', 'in', '("cancelled","void","refunded")')
            .order('created_at', { ascending: false });
          // A package sale linked to this visit is not the visit's own bill;
          // its installments are collected via packageDueInvoiceId (KAN-162).
          if (tokenInvs) invoiceCandidates = tokenInvs.filter((i: any) => i.invoice_type !== 'package');
        }

        const existingInvoices = invoiceCandidates;

        let loadedInvoice: any = null;

        if (existingInvoices && existingInvoices.length > 0) {
          const withBalance = existingInvoices.find(
            (i: any) => (Number(i.total_amount) || 0) - (Number(i.paid_amount) || 0) > 1,
          );
          let inv = withBalance || existingInvoices[0];
          // Repair stale totals (phantom sub-₹1 balances) before the POS shows them.
          if (needsReconcile(inv)) {
            const res = await reconcileInvoiceIfNeeded(inv, clinicId, 'pos_modal');
            if (res.reconciled) {
              const { data: fresh } = await supabase
                .from('invoices')
                .select('*, invoice_items(*)').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
                .eq('id', inv.id)
                .maybeSingle();
              if (fresh) inv = fresh as any;
            }
          }
          loadedInvoice = inv;
        }

        // An invoice raised from the patient profile has no appointment link, so
        // the POS used to ignore it and open a fresh ₹0 draft. Adopt the
        // patient's most recent unlinked open invoice instead, and link it.
        if (!loadedInvoice && appointment.patientId && aptClinicId) {
          const { data: openInvoices } = await supabase
            .from('invoices')
            .select('*, invoice_items(*)').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
            .eq('patient_id', appointment.patientId)
            .eq('clinic_id', aptClinicId)
            .is('token_id', null)
            .not('status', 'in', '("cancelled","void","refunded")')
            .order('created_at', { ascending: false })
            .limit(10);
          // Package sales keep their own bill; adopting one onto a visit blocked
          // the visit's own bill (KAN-162).
          const open = (openInvoices || []).find(
            (i: any) => i.invoice_type !== 'package'
              && (Number(i.total_amount) || 0) - (Number(i.paid_amount) || 0) > 1,
          );
          if (open) {
            await supabase.from('invoices').update({ token_id: appointment.id }).eq('id', open.id).eq('clinic_id', aptClinicId);
            loadedInvoice = { ...open, token_id: appointment.id };
          }
        }

        if (loadedInvoice) {
          setExistingInvoice(loadedInvoice);

          // Real payment rows — "Previously Paid" must be explainable, not just
          // a number incremented on the invoice header.
          const { data: payRows } = await supabase
            .from('payments')
            .select('amount, payment_method, payment_date, is_refund, status')
            .eq('invoice_id', loadedInvoice.id)
            .order('payment_date', { ascending: true });
          setPaymentHistory(payRows || []);

          // The POS must bill exactly what the invoice says — deriving lines from
          // the appointment made gateway totals disagree with the invoice.
          const invItems = (loadedInvoice.invoice_items || []) as any[];
          if (invItems.length > 0) {
            const invoiceLines = invItems
              .filter(i => !['consumable', 'product', 'medicine'].includes(i.item_type))
              .map(i => ({
                name: i.item_name || 'Item',
                price: Number(i.unit_price ?? 0) * (Number(i.quantity) || 1) - (Number(i.discount_amount) || 0),
                category: i.item_type || undefined,
                invoiceItemId: i.id,
                refId: i.ref_id,
                itemType: i.item_type,
              }));
            // Services shown on the patient card but not yet on the invoice
            // must still be billed — add them as new lines.
            const norm = (n: any) => String(n || '').trim().toLowerCase();
            const have = new Set(invoiceLines.map(l => norm(l.name)));
            const { data: aptSvcRows } = await supabase
              .from('appointment_services')
              .select('service_name, price, service_category')
              .in('appointment_id', appointmentIds);
            const candidates: any[] = [
              ...(aptSvcRows || []).map((s: any) => ({ name: s.service_name, price: Number(s.price) || 0, category: s.service_category || undefined })),
              ...((appointment.services || []) as any[]),
              ...String(appointment.serviceName || '').split(/\s*\+\s*/).filter(Boolean).map(n => ({ name: n, price: 0 })),
            ];
            const extras: any[] = [];
            for (const c of candidates) {
              const k = norm(c?.name);
              if (!k || have.has(k)) continue;
              have.add(k);
              extras.push(c);
            }
            setServices(extras.length ? [...invoiceLines, ...(await backfillServicePrices(extras, aptClinicId))] : invoiceLines);
            const invConsumables = invItems
              .filter(i => i.item_type === 'consumable' || i.item_type === 'product' || i.item_type === 'medicine')
              .map(i => ({
                name: i.item_name || 'Consumable',
                quantity: Number(i.quantity) || 1,
                unitCost: Number(i.unit_price) || 0,
                totalCost: Number(i.unit_price ?? 0) * (Number(i.quantity) || 1),
                invoiceItemId: i.id,
              }));
            const pricedConsumables = await backfillConsumablePrices(invConsumables, aptClinicId, appointment.branchId);
            setConsumables(pricedConsumables);

            // Repair any ₹0 draft line on the existing invoice asynchronously
            for (const pc of pricedConsumables) {
              if (!isFinalizedInvoice(loadedInvoice) && pc.invoiceItemId && pc.unitCost > 0) {
                const originalItem = invItems.find(i => i.id === pc.invoiceItemId);
                if (originalItem && (Number(originalItem.unit_price) || 0) <= 0) {
                  const prodTaxRate = getTaxRate('product');
                  const taxAmt = pc.totalCost * (prodTaxRate / 100);
                  supabase.from('invoice_items').update({
                    unit_price: pc.unitCost,
                    tax_percent: prodTaxRate,
                    tax_amount: taxAmt,
                    cgst_amount: taxAmt / 2,
                    sgst_amount: taxAmt / 2,
                    total_amount: pc.totalCost + taxAmt,
                  } as any).eq('id', pc.invoiceItemId).then(() => {});
                }
              }
            }
            setLoadingData(false);
            return;
          }
        }




        const { data: servicesData, error: servicesError } = await supabase
          .from('appointment_services')
          .select('service_name, price, service_category, procedure_id, clinic_procedures(discount_type, discount_value, base_price)')
          .in('appointment_id', appointmentIds);

        if (servicesError) throw servicesError;

        const fetchedServices: AppointmentService[] = (servicesData || []).map(s => {
          const proc = s.clinic_procedures as any;
          let effectivePrice = Number(s.price) || 0;
          let originalPrice: number | undefined;

          if (proc && proc.discount_value && proc.discount_value > 0) {
            const basePrice = Number(proc.base_price) || effectivePrice;
            originalPrice = basePrice;
            if (proc.discount_type === 'percentage') {
              effectivePrice = basePrice * (1 - proc.discount_value / 100);
            } else if (proc.discount_type === 'amount') {
              effectivePrice = Math.max(basePrice - proc.discount_value, 0);
            }
            effectivePrice = Math.round(effectivePrice * 100) / 100;
          }

          return {
            name: s.service_name,
            price: effectivePrice,
            category: s.service_category || undefined,
            originalPrice,
            discountPercent: proc?.discount_type === 'percentage' ? proc.discount_value : undefined,
            discountAmount: proc?.discount_type === 'amount' ? proc.discount_value : undefined,
          };
        });
        
        // Never let a booked service render as ₹0.00 — resolve from the
        // clinic procedure catalogue / keyword defaults first.
        const priced = await backfillServicePrices(fetchedServices, aptClinicId);

        if (priced.length === 0 && appointment.services && appointment.services.length > 0) {
          setServices(await backfillServicePrices(appointment.services, aptClinicId));
        } else if (priced.length > 0) {
          // Services shown on the patient card but missing from the saved
          // service rows must still be billed — merge them in by name.
          const have = new Set(priced.map((p) => (p.name || '').trim().toLowerCase()));
          const extras = (appointment.services || []).filter(
            (sv: any) => sv?.name && !have.has(String(sv.name).trim().toLowerCase()),
          );
          setServices(extras.length ? [...priced, ...(await backfillServicePrices(extras, aptClinicId))] : priced);
        } else {
          const isConsultation = appointment.serviceType?.toLowerCase().includes('consultation') ||
            appointment.serviceName?.toLowerCase().includes('consultation');
          const resolved = await resolveServicePrice(appointment.serviceName, aptClinicId);
          let fallbackPrice = resolved.price;
          if (isConsultation && defaultConsultationPrice && defaultConsultationPrice > 0) {
            fallbackPrice = defaultConsultationPrice;
          } else if (!fallbackPrice && defaultConsultationPrice) {
            fallbackPrice = defaultConsultationPrice;
          }
          setServices([{ name: resolved.name || appointment.serviceName, price: fallbackPrice || 0 }]);
        }

        const { data: consumablesData, error: consumablesError } = await supabase
          .from('appointment_consumables')
          .select(`
            id,
            quantity_used,
            unit_cost,
            charged_price,
            mrp,
            inventory_item_id,
            inventory_items (id, item_name, selling_price, mrp, gst_percent)
          `)
          .in('appointment_id', appointmentIds);

        if (consumablesError) throw consumablesError;

        const rawConsumables = (consumablesData || []).map(c => {
          const invItem = c.inventory_items as any;
          const qty = Number(c.quantity_used) || 1;
          const unitCost =
            Number(c.charged_price) ||
            Number(invItem?.selling_price) ||
            Number(c.mrp) ||
            Number(invItem?.mrp) ||
            Number(c.unit_cost) ||
            0;
          return {
            id: c.id,
            name: invItem?.item_name || 'Consumable',
            quantity: qty,
            unitCost,
            totalCost: unitCost * qty,
          };
        });

        const pricedConsumables = await backfillConsumablePrices(rawConsumables, aptClinicId, appointment.branchId);
        setConsumables(pricedConsumables);

        // Update appointment_consumables in DB if charged_price was 0 but resolved now
        for (const pc of pricedConsumables) {
          if (pc.id && pc.unitCost > 0) {
            const raw = rawConsumables.find(r => r.id === pc.id);
            if (raw && raw.unitCost <= 0) {
              supabase.from('appointment_consumables').update({
                charged_price: pc.unitCost,
                unit_cost: pc.unitCost,
                mrp: (pc as { mrp?: number }).mrp || pc.unitCost,
              } as any).eq('id', pc.id).then(() => {});
            }
          }
        }
      } catch (error) {
        console.error('Error fetching billing data:', error);
      } finally {
        setLoadingData(false);
      }
    };
    fetchData();
  }, [appointment.id, appointment.services, appointment.serviceName]);

  // Fetch plan session info
  useEffect(() => {
    const fetchPlanInfo = async () => {
      const info = await getAppointmentPlanInfo(appointment.id);
      if (info) {
        setPlanInfo({ planName: info.planName, sessionNumber: info.sessionNumber, totalSessions: info.totalSessions });
      }
    };
    fetchPlanInfo();
  }, [appointment.id, getAppointmentPlanInfo]);

  const lineTaxType = (s: AppointmentService): 'consultation' | 'procedure' =>
    (s.name?.toLowerCase().includes('consultation') || s.category?.toLowerCase().includes('consultation')) ? 'consultation' : 'procedure';
  // Price editing is for new bills only; saved/paid invoices go through refunds or credit notes.
  const canEditLinePrices = priceEditor.canEdit && !existingInvoice && !completedInvoice
    && (appointment.paymentStatus as string) !== 'package_covered';

  // Build invoice_items payloads with category-specific tax
  const buildItemPayloads = (invoiceId: string) => {
    const serviceItems = services.map(s => {
      const isConsultation = s.name?.toLowerCase().includes('consultation') || s.category?.toLowerCase().includes('consultation');
      const itemTaxRate = getTaxRate(isConsultation ? 'consultation' : 'procedure');
      const sTax = s.price * (itemTaxRate / 100);
      const itemDiscountPercent = s.discountPercent || 0;
      const pe = s.priceEdit;
      // Edited above the list price: bill the new price outright (not a negative discount).
      const listForLine = s.originalPrice || s.price;
      const raised = !!pe && s.price >= listForLine;
      const itemDiscountAmount = raised ? 0 : (s.originalPrice ? Math.max(s.originalPrice - s.price, 0) : 0);
      return {
        invoice_id: invoiceId, item_type: 'service', item_name: s.name, quantity: 1,
        unit_price: raised ? s.price : listForLine,
        tax_percent: itemTaxRate, tax_amount: sTax, cgst_amount: sTax / 2, sgst_amount: sTax / 2,
        total_amount: s.price + sTax,
        discount_percent: raised ? 0 : (pe && listForLine > 0 ? Math.round((itemDiscountAmount / listForLine) * 10000) / 100 : itemDiscountPercent),
        discount_amount: itemDiscountAmount,
        ...(pe ? {
          original_unit_price: pe.listPrice, entered_price: pe.enteredPrice, price_entry_mode: pe.mode,
          price_edited_by: pe.editedBy || null, price_edited_by_name: pe.editedByName,
          price_edited_at: pe.editedAt, price_edit_reason: pe.reason || null,
        } : {}),
      };
    });
    const consumableItems = consumables.map(c => {
      const itemTaxRate = getTaxRate('product');
      const cTax = c.totalCost * (itemTaxRate / 100);
      return {
        invoice_id: invoiceId, item_type: 'consumable', item_name: c.name, quantity: c.quantity, unit_price: c.unitCost,
        tax_percent: itemTaxRate, tax_amount: cTax, cgst_amount: cTax / 2, sgst_amount: cTax / 2,
        total_amount: c.totalCost + cTax, discount_percent: 0, discount_amount: 0,
      };
    });
    return { serviceItems, consumableItems, all: [...serviceItems, ...consumableItems] };
  };

  // Handle adding items from catalog picker
  // Handle adding items from catalog picker
  const handleCatalogItemSelected = useCallback(async (refId: string, type: BillingItemType) => {
    if (existingInvoice && isFinalizedInvoice(existingInvoice)) {
      toast({ title: 'This bill is settled', description: 'Create a new bill for extra items.' });
      return;
    }
    const options = catalog.getItemOptions(type);
    const item = options.find(o => o.id === refId);
    if (!item) return;
    billLinesEditedRef.current = true;

    let price = 0;
    if (type === 'lab_test') {
      const lt = catalog.findLabTest?.(refId);
      if (lt) {
        price = Number(lt.price || 0);
        if (lt.discount_type === 'percent' && lt.discount_value) {
          price = Math.max(0, price * (1 - lt.discount_value / 100));
        } else if (lt.discount_type === 'amount' && lt.discount_value) {
          price = Math.max(0, price - lt.discount_value);
        }
      }
    } else if (type === 'procedure' || type === 'consultation') {
      const proc = catalog.findProcedure?.(refId);
      if (proc) {
        price = Number(proc.base_price || 0);
        if (proc.discount_type === 'percentage' && proc.discount_value) {
          price = Math.max(0, price * (1 - proc.discount_value / 100));
        } else if (proc.discount_type === 'amount' && proc.discount_value) {
          price = Math.max(0, price - proc.discount_value);
        }
      }
    } else if (type === 'product' || type === 'medicine') {
      const prod = catalog.findProduct?.(refId);
      if (prod) {
        price = Number(prod.selling_price || prod.mrp || 0);
      }
      if (!price) {
        const resolved = await resolveProductOrMedicinePrice(item.label, clinicIdState || (appointment as { clinicId?: string }).clinicId, appointment.branchId);
        if (resolved.price > 0) price = resolved.price;
      }
    } else if (type === 'service') {
      const svc = catalog.findService?.(refId);
      if (svc) {
        price = Number(svc.default_price || svc.base_price || 0);
      }
    } 
    if (!price) {
      const match = item.detail.match(/^[^\d]*([\d.]+)/);
      price = match ? parseFloat(match[1]) : 0;
    }

    if (type === 'product' || type === 'medicine') {
      if (existingInvoice?.id) {
        try {
          const prodTaxRate = getTaxRate('product');
          const lineTaxAmt = Number(((price * prodTaxRate) / 100).toFixed(2));
          const cgst = Number((lineTaxAmt / 2).toFixed(2));
          const sgst = Number((lineTaxAmt - cgst).toFixed(2));
          const lineTotal = Number((price + lineTaxAmt).toFixed(2));

          const { data: insertedItem } = await supabase.from('invoice_items').insert({
            invoice_id: existingInvoice.id,
            item_type: 'consumable',
            item_name: item.label,
            quantity: 1,
            unit_price: price,
            discount_percent: 0,
            discount_amount: 0,
            tax_percent: prodTaxRate,
            tax_amount: lineTaxAmt,
            cgst_amount: cgst,
            sgst_amount: sgst,
            total_amount: lineTotal,
            ref_id: refId || null,
          } as any).select('id').maybeSingle();

          const newSubtotal = Number((subtotal + price).toFixed(2));
          const newTax = Number((tax + lineTaxAmt).toFixed(2));
          const newCgst = Number((effectiveCgst + cgst).toFixed(2));
          const newSgst = Number((effectiveSgst + sgst).toFixed(2));
          const newTotal = Number((total + lineTotal).toFixed(2));

          await supabase.from('invoices').update({
            subtotal: newSubtotal,
            tax_amount: newTax,
            cgst_total: newCgst,
            sgst_total: newSgst,
            total_amount: newTotal,
          } as any).eq('id', existingInvoice.id);

          setExistingInvoice((prev: any) => prev ? {
            ...prev,
            subtotal: newSubtotal,
            tax_amount: newTax,
            cgst_total: newCgst,
            sgst_total: newSgst,
            total_amount: newTotal,
            invoice_items: [...(prev.invoice_items || []), {
              id: insertedItem?.id,
              invoice_id: existingInvoice.id,
              item_type: 'consumable',
              item_name: item.label,
              quantity: 1,
              unit_price: price,
              total_amount: lineTotal,
              ref_id: refId || null,
            }],
          } : null);

          toast({
            title: 'Item added to bill',
            description: `${item.label} added to ${existingInvoice.invoice_number || 'invoice'}.`,
          });
        } catch (e) {
          console.error('Failed to persist added product to existing invoice:', e);
        }
      }
      setConsumables(prev => [...prev, { name: item.label, quantity: 1, unitCost: price, totalCost: price }]);
      return;
    }

    let insertedInvoiceItemId: string | undefined;
    let createdLabOrderId: string | undefined;

    if (existingInvoice?.id) {
      try {
        const effectiveClinic = clinicIdState || existingInvoice.clinic_id;
        if (type === 'lab_test') {
          const { data: o } = await (supabase as any).from('lab_test_orders').insert({
            order_number: `LAB-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
            clinic_id: effectiveClinic,
            branch_id: appointment.branchId || existingInvoice.branch_id || null,
            patient_id: appointment.patientId,
            doctor_id: appointment.providerId || appointment.patientId,
            test_id: refId || null,
            test_name: item.label,
            appointment_id: appointment.id,
            priority: 'routine',
            status: 'pending',
          }).select('id').maybeSingle();
          createdLabOrderId = o?.id;
        }

        const isConsultation = item.label.toLowerCase().includes('consultation') || type === 'consultation';
        const lineTaxRate = getTaxRate(isConsultation ? 'consultation' : 'procedure');
        const lineTaxAmt = Number(((price * lineTaxRate) / 100).toFixed(2));
        const cgst = Number((lineTaxAmt / 2).toFixed(2));
        const sgst = Number((lineTaxAmt - cgst).toFixed(2));
        const lineTotal = Number((price + lineTaxAmt).toFixed(2));

        const { data: insertedItem } = await supabase.from('invoice_items').insert({
          invoice_id: existingInvoice.id,
          item_type: type,
          item_name: item.label,
          quantity: 1,
          unit_price: price,
          discount_percent: 0,
          discount_amount: 0,
          tax_percent: lineTaxRate,
          tax_amount: lineTaxAmt,
          cgst_amount: cgst,
          sgst_amount: sgst,
          total_amount: lineTotal,
          ref_id: createdLabOrderId || null,
        } as any).select('id').maybeSingle();

        insertedInvoiceItemId = insertedItem?.id;

        const newSubtotal = Number((subtotal + price).toFixed(2));
        const newTax = Number((tax + lineTaxAmt).toFixed(2));
        const newCgst = Number((effectiveCgst + cgst).toFixed(2));
        const newSgst = Number((effectiveSgst + sgst).toFixed(2));
        const newTotal = Number((total + lineTotal).toFixed(2));

        await supabase.from('invoices').update({
          subtotal: newSubtotal,
          tax_amount: newTax,
          cgst_total: newCgst,
          sgst_total: newSgst,
          total_amount: newTotal,
        } as any).eq('id', existingInvoice.id);

        setExistingInvoice((prev: any) => prev ? {
          ...prev,
          subtotal: newSubtotal,
          tax_amount: newTax,
          cgst_total: newCgst,
          sgst_total: newSgst,
          total_amount: newTotal,
          invoice_items: [...(prev.invoice_items || []), {
            id: insertedInvoiceItemId,
            invoice_id: existingInvoice.id,
            item_type: type,
            item_name: item.label,
            quantity: 1,
            unit_price: price,
            total_amount: lineTotal,
            ref_id: createdLabOrderId,
          }],
        } : null);

        toast({
          title: 'Item added to bill',
          description: `${item.label} added to ${existingInvoice.invoice_number || 'invoice'}.`,
        });
      } catch (e) {
        console.error('Failed to persist added item to existing invoice:', e);
      }
    }

    setServices(prev => [...prev, {
      name: item.label,
      price,
      category: type,
      invoiceItemId: insertedInvoiceItemId,
      refId: createdLabOrderId,
      itemType: type,
    }]);
  }, [catalog, clinicIdState, existingInvoice, appointment, getTaxRate, subtotal, tax, total, effectiveCgst, effectiveSgst, toast]);

  const handleRemoveService = useCallback(async (idx: number) => {
    if (existingInvoice && isFinalizedInvoice(existingInvoice)) return;
    const serviceToRemove = services[idx];
    if (!serviceToRemove) return;

    billLinesEditedRef.current = true;
    const remainingServices = services.filter((_, i) => i !== idx);
    setServices(remainingServices);
    setPriceDrafts({});

    if ((appointment as any).services) {
      (appointment as any).services = ((appointment as any).services || []).filter(
        (s: any) => s.name?.trim().toLowerCase() !== serviceToRemove.name?.trim().toLowerCase()
      );
    }

    try {
      if (serviceToRemove.invoiceItemId) {
        await supabase.from('invoice_items').delete().eq('id', serviceToRemove.invoiceItemId);
      } else if (existingInvoice?.id) {
        await supabase.from('invoice_items').delete()
          .eq('invoice_id', existingInvoice.id)
          .eq('item_name', serviceToRemove.name);
      }

      if (serviceToRemove.refId) {
        await supabase.from('lab_test_orders').delete().eq('id', serviceToRemove.refId);
      }
      if (serviceToRemove.category === 'lab_test' || serviceToRemove.itemType === 'lab_test') {
        await supabase.from('lab_test_orders').delete()
          .eq('appointment_id', appointment.id)
          .eq('test_name', serviceToRemove.name)
          .eq('status', 'pending');
      }

      await supabase.from('appointment_services').delete()
        .eq('appointment_id', appointment.id)
        .ilike('service_name', serviceToRemove.name);

      if (existingInvoice?.id) {
        const newServiceAmount = remainingServices.reduce((sum, s) => sum + s.price, 0);
        const consumablesCost = consumables.reduce((sum, c) => sum + c.totalCost, 0);
        const newSubtotal = newServiceAmount + consumablesCost;

        let totalTax = 0;
        remainingServices.forEach(s => {
          const isConsultation = s.name?.toLowerCase().includes('consultation') || s.category?.toLowerCase().includes('consultation');
          totalTax += s.price * (getTaxRate(isConsultation ? 'consultation' : 'procedure') / 100);
        });
        consumables.forEach(c => {
          totalTax += c.totalCost * (getTaxRate('product') / 100);
        });

        const newManualDiscount = discountType === 'percentage'
          ? newSubtotal * (discountValue / 100)
          : (discountType === 'flat' ? Math.min(discountValue, newSubtotal) : 0);
        const newProvisionalAfterDiscount = Math.max(0, newSubtotal - newManualDiscount);
        const discountRatio = newSubtotal > 0 ? newProvisionalAfterDiscount / newSubtotal : 1;
        const adjustedTax = totalTax * discountRatio;
        const newTotal = Number((newProvisionalAfterDiscount + adjustedTax).toFixed(2));
        const cgst = Number((adjustedTax / 2).toFixed(2));
        const sgst = Number((adjustedTax - cgst).toFixed(2));

        await supabase.from('invoices').update({
          subtotal: newSubtotal,
          tax_amount: adjustedTax,
          cgst_total: cgst,
          sgst_total: sgst,
          total_amount: newTotal,
        } as any).eq('id', existingInvoice.id);

        setExistingInvoice((prev: any) => prev ? {
          ...prev,
          subtotal: newSubtotal,
          tax_amount: adjustedTax,
          cgst_total: cgst,
          sgst_total: sgst,
          total_amount: newTotal,
          invoice_items: (prev.invoice_items || []).filter((it: any) =>
            serviceToRemove.invoiceItemId ? it.id !== serviceToRemove.invoiceItemId : it.item_name !== serviceToRemove.name
          ),
        } : null);
      }

      toast({
        title: 'Item removed',
        description: `${serviceToRemove.name} was removed from the bill.`,
      });
    } catch (err: any) {
      console.error('Failed to persist item removal:', err);
    }
  }, [services, appointment, existingInvoice, consumables, discountType, discountValue, getTaxRate, toast]);

  const handlePackageSelected = useCallback((packageId: string) => {
    const pkg = catalog.packages?.find((p: any) => p.id === packageId);
    if (!pkg) return;
    billLinesEditedRef.current = true;

    const procedures = (pkg.included_procedures as any[]) || [];
    procedures.forEach((proc: any) => {
      setServices(prev => [...prev, {
        name: `${proc.procedure_name} (${pkg.package_name})`,
        price: (proc.price_per_session || 0) * (proc.sessions || 1),
        category: 'procedure',
      }]);
      (proc.services || []).forEach((svc: any) => {
        setServices(prev => [...prev, {
          name: `${svc.service_name} (${pkg.package_name})`,
          price: svc.price || 0,
          category: 'service',
        }]);
      });
    });
  }, [catalog.packages]);

  // Process payment
  const handlePayment = async () => {
    if (isFullyPaid) {
      toast({
        title: 'Invoice already settled',
        description: `${existingInvoice?.invoice_number || 'This invoice'} has no outstanding balance.`,
        variant: 'destructive',
      });
      return;
    }
    if (needsPricing) {
      toast({
        title: 'Set a price first',
        description: `${unpricedServices.map((s) => s.name).join(', ')} has no price. Enter the amount in the Price column — it applies to this bill only.`,
        variant: 'destructive',
      });
      return;
    }
    if (nothingToCollect) {
      toast({
        title: 'Nothing to collect',
        description: 'This bill totals ₹0.00. Add an item or set a price first.',
        variant: 'destructive',
      });
      return;
    }

    if (effectiveRemaining > 0.01 && !processor.allowPartialPayment) {
      toast({
        title: 'Incomplete payment',
        description: `₹${effectiveRemaining.toFixed(2)} remaining. Enable partial payment to proceed.`,
        variant: 'destructive' 
      });
      return;
    }


    try {
      // The bill belongs to the appointment's clinic. Looking it up from the
      // provider's doctor profile failed for therapists/staff ("Clinic not found").
      const { data: aptClinic } = await supabase
        .from('appointments')
        .select('clinic_id')
        .eq('id', appointment.id)
        .maybeSingle();
      const clinicId = aptClinic?.clinic_id || clinicIdState;
      if (!clinicId) throw new Error('Clinic not found for this appointment');

      const actualPaidAmount = processor.paidAmount;
      let invoice: any;
      const itemPayloads = buildItemPayloads('temp');

      if (existingInvoice) {
        // === UPDATE EXISTING INVOICE via unified processor ===
        // Update any existing items on the invoice that were previously ₹0 and now have prices
        for (const it of itemPayloads.all) {
          const matchingExisting = (existingInvoice.invoice_items || []).find(
            (i: any) => `${i.item_type}:${i.item_name}` === `${it.item_type}:${it.item_name}` && (Number(i.unit_price) || 0) <= 0
          );
          if (matchingExisting && (Number(it.unit_price) || 0) > 0) {
            await supabase.from('invoice_items').update({
              unit_price: it.unit_price,
              tax_percent: it.tax_percent,
              tax_amount: it.tax_amount,
              cgst_amount: it.cgst_amount,
              sgst_amount: it.sgst_amount,
              total_amount: it.total_amount,
            } as any).eq('id', matchingExisting.id);
          }
        }

        const existingItemNames = new Set(
          (existingInvoice.invoice_items || []).map((i: any) => `${i.item_type}:${i.item_name}`)
        );
        const newItemPayloads = itemPayloads.all
          .filter(item => !existingItemNames.has(`${item.item_type}:${item.item_name}`))
          .map(item => ({ ...item, invoice_id: existingInvoice.id }));

        const result = await processor.recordSupplementaryPayment({
          clinicId,
          existingInvoiceId: existingInvoice.id,
          totals: {
            subtotal, itemDiscounts: 0, invoiceDiscount: effectiveInvoiceDiscount,
            totalDiscount: effectiveInvoiceDiscount, taxableAmount: effectiveTaxable,
            taxAmount: effectiveTax, cgst: effectiveCgst, sgst: effectiveSgst, igst: 0, isInterstate: false,
            grandTotalBeforePostDisc: baseTotal, postTaxDiscount: 0,
            reverseDiscount: effectiveReverseDiscount, total,
          },
          discountPercent: discountType === 'percentage' ? discountValue : 0,
          settleTotal: finalAmountOverride,
          newItemPayloads: newItemPayloads as any,
        });

        // Installment allocation is committed by the atomic collection transaction.

        const { data: updatedInvoice } = await supabase
          .from('invoices').select('*').eq('id', existingInvoice.id).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000').single();
        invoice = updatedInvoice || existingInvoice;
        invoice._invoiceStatus = result.status;

        const appointmentIds = appointment.mergedIds?.length ? appointment.mergedIds : [appointment.id];
        const updatePayload: Record<string, any> = { 
          payment_status: result.status === 'paid' ? 'paid' : 'partial'
        };
        if (appointment.status === 'amended' && result.status === 'paid') {
          updatePayload.status = 'completed';
          updatePayload.service_completed_at = new Date().toISOString();
        }
        await supabase.from('appointments').update(updatePayload as any).in('id', appointmentIds);

        setCompletedInvoice({
          ...invoice,
          invoice_number: invoice.invoice_number || existingInvoice.invoice_number,
          patient: { full_name: appointment.patientName, phone: appointment.patientPhone },
          items: itemPayloads.all,
          payments: processor.payments.filter(p => p.amount > 0).map(p => ({ payment_method: p.method, amount: p.amount })),
          paid_amount: result.newTotalPaid, balance_amount: result.balance, status: result.status,
        });

        toast({ 
          title: result.status === 'paid' ? 'Payment successful!' : 'Supplementary payment recorded',
          description: result.status !== 'paid' ? `Balance remaining: ₹${result.balance.toFixed(2)}` : undefined
        });

      } else {
        // Re-check immediately before creating: a double-click or a slow first
        // load previously produced two invoices for the same appointment.
        const { data: raceInvoices } = await supabase
          .from('invoices')
          .select('*, invoice_items(*)').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000')
          .eq('token_id', appointment.id)
          .not('status', 'in', '("cancelled","void","refunded")')
          .order('created_at', { ascending: false })
          .limit(1);
        if (raceInvoices && raceInvoices.length > 0) {
          setExistingInvoice(raceInvoices[0]);
          toast({
            title: 'Invoice already exists',
            description: `${raceInvoices[0].invoice_number} was created for this appointment. Collect the balance on it instead.`,
            variant: 'destructive',
          });
          return;
        }

        // === CREATE NEW INVOICE via unified processor ===
        const result = await processor.createInvoiceWithPayment({

          clinicId,
          patientId: appointment.patientId,
          doctorId: appointment.providerId,
          tokenId: appointment.id,
          totals: {
            subtotal, itemDiscounts: 0, invoiceDiscount: effectiveInvoiceDiscount,
            totalDiscount: effectiveInvoiceDiscount, taxableAmount: effectiveTaxable,
            taxAmount: effectiveTax, cgst: effectiveCgst, sgst: effectiveSgst, igst: 0, isInterstate: false,
            grandTotalBeforePostDisc: baseTotal, postTaxDiscount: 0,
            reverseDiscount: effectiveReverseDiscount, total,
          },
          discountPercent: discountType === 'percentage' ? discountValue : 0,
          itemPayloads: itemPayloads.all.map(p => ({ ...p, invoice_id: 'temp' })) as any,
        });

        invoice = result.invoice;

        // Persist tip + checkout options + note
        if (invoice?.id && (tipAmount > 0 || invoiceNote || sendEmail || sendSms)) {
          await supabase.from('invoices').update({
            tip_amount: tipAmount || 0,
            tip_distribution: tipDistribution as any,
            send_email: sendEmail,
            send_sms: sendSms,
            notes: invoiceNote || null,
          }).eq('id', invoice.id);
        }

        const appointmentIds = appointment.mergedIds?.length ? appointment.mergedIds : [appointment.id];
        const updatePayload: Record<string, any> = { 
          payment_status: result.status === 'paid' ? 'paid' : 'partial'
        };
        if (appointment.status === 'amended' && result.status === 'paid') {
          updatePayload.status = 'completed';
          updatePayload.service_completed_at = new Date().toISOString();
        }
        await supabase.from('appointments').update(updatePayload as any).in('id', appointmentIds);

        if (planInfo) {
          await linkInvoiceToPlanSession(invoice.id, appointment.id);
        }

        // Membership: log ledger + earn points on completed POS sale
        if (activeMembership && clinicId) {
          try {
            const memberItems = itemPayloads.all.map((p: any) => ({
              uid: p.id || '', item_type: (p.item_type || 'service') as any,
              item_name: p.item_name || '', ref_id: p.ref_id || '',
              quantity: Number(p.quantity || 1), unit_price: Number(p.unit_price || 0),
              discount_percent: Number(p.discount_percent || 0),
              tax_percent: Number(p.tax_percent || 0), total_amount: Number(p.total_amount || 0),
            }));
            const pointsEarned = computePointsEarned(memberItems as any, activeMembership);
            await recordMembershipUsage({
              clinic_id: clinicId,
              patient_id: appointment.patientId,
              membership: activeMembership,
              invoice_id: invoice.id,
              membership_discount: 0,
              points_earned: pointsEarned,
              points_redeemed: 0,
            });
          } catch (e) { console.error('Membership usage logging failed:', e); }
        }

        const balanceRemaining = total - actualPaidAmount;
        setCompletedInvoice({
          ...invoice,
          invoice_number: invoice.invoice_number || `INV-${format(new Date(), 'yyyyMMdd')}-${invoice.id.slice(0, 4).toUpperCase()}`,
          patient: { full_name: appointment.patientName, phone: appointment.patientPhone },
          items: itemPayloads.all,
          payments: processor.payments.filter(p => p.amount > 0).map(p => ({ payment_method: p.method, amount: p.amount })),
          paid_amount: actualPaidAmount, balance_amount: balanceRemaining, status: result.status,
        });

        toast({ 
          title: result.status === 'paid' ? 'Payment successful!' : 'Partial payment recorded',
          description: result.status !== 'paid' ? `Balance remaining: ₹${balanceRemaining.toFixed(2)}` : undefined
        });
      }

      setShowDeliveryDialog(true);
    } catch (error: any) {
      console.error('Payment error:', error);
      toast({ title: 'Payment failed', description: error.message, variant: 'destructive' });
    }
  };

  // A "Receipt" only exists once the bill is fully settled; otherwise the
  // document is still an Invoice with an outstanding balance.
  const isFullySettled = completedInvoice?.status === 'paid';
  const documentLabel = isFullySettled ? 'Receipt' : 'Invoice';

  // Same document model as Patient Profile → Invoice, so print / PDF match it.
  const { model: invoiceDocModel, reconcileNow: reconcileInvoiceDoc } = useInvoiceDocument({
    invoice: completedInvoice || {},
    items: completedInvoice?.items,
    payments: completedInvoice?.payments,
    clinic: {
      name: branding.name,
      address: (branding as any).address,
      phone: (branding as any).phone,
      email: (branding as any).email,
      gstin: (branding as any).gstin,
      logoUrl: branding.logoUrl,
    },
  });

  const handlePrintReceipt = async () => {
    if (!completedInvoice) return;
    setPrintingReceipt(true);
    try {
      await reconcileInvoiceDoc();
      await printBill(invoiceDocModel, isNoGst, 'a4', docLang);
    } catch (error) {
      console.error('Print error:', error);
      toast({ title: `Failed to print ${documentLabel.toLowerCase()}`, variant: 'destructive' });
    } finally {
      setPrintingReceipt(false);
    }
  };

  const handleDownloadReceipt = async () => {
    if (!completedInvoice) return;
    try {
      await reconcileInvoiceDoc();
      await downloadBillPdf(invoiceDocModel, isNoGst, 'a4', docLang);
      toast({ title: `${documentLabel} downloaded!` });
    } catch (error) {
      console.error('PDF error:', error);
      toast({ title: `Failed to download ${documentLabel.toLowerCase()}`, variant: 'destructive' });
    }
  };

  const handleSendInvoice = async () => {
    if (!completedInvoice || deliveryChannels.length === 0) return;
    setSendingInvoice(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-invoice', {
        body: { invoice_id: completedInvoice.id, channels: deliveryChannels, language: docLang }
      });
      if (error) throw error;
      const successCount = data.results?.filter((r: any) => r.success).length || 0;
      if (successCount > 0) toast({ title: `Invoice sent via ${successCount} channel(s)` });
      else toast({ title: 'Failed to send invoice', variant: 'destructive' });
      setShowDeliveryDialog(false);
      const newPaymentStatus = completedInvoice?.status === 'paid' ? 'paid' : 'partial';
      const newStatus = (appointment.status === 'amended' && completedInvoice?.status === 'paid') ? 'completed' : appointment.status;
      onComplete({ ...appointment, paymentStatus: newPaymentStatus, status: newStatus });
    } catch (error: any) {
      console.error('Send invoice error:', error);
      toast({ title: 'Failed to send invoice', description: error.message, variant: 'destructive' });
    } finally {
      setSendingInvoice(false);
    }
  };

  const handleSkipDelivery = () => {
    setShowDeliveryDialog(false);
    const newPaymentStatus = completedInvoice?.status === 'paid' ? 'paid' : 'partial';
    const newStatus = (appointment.status === 'amended' && completedInvoice?.status === 'paid') ? 'completed' : appointment.status;
    onComplete({ ...appointment, paymentStatus: newPaymentStatus, status: newStatus });
  };

  const handleClose = () => {
    if (completedInvoice) { handleSkipDelivery(); return; }
    onClose();
  };

  const amountDueNow = existingInvoice ? Math.max(total - previouslyPaid, 0) : total;
  const overpaidBy = processor.paidAmount - effectiveAmountDueNow;
  const isOverpaid = overpaidBy > 0.01;

  if ((appointment.paymentStatus as string) === 'package_covered' || coveredByPackage) {
    return (
      <div className="fixed inset-0 z-modal flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative w-full max-w-md bg-background rounded-2xl shadow-2xl p-6 space-y-3">
          <h2 className="text-lg font-semibold text-foreground">Covered by package</h2>
          <p className="text-sm text-muted-foreground">
            {appointment.serviceName || 'This appointment'} for {appointment.patientName} is paid through the
            patient's package. No payment needs to be collected.
          </p>
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
      
      {/* Stacks into one scrollable column on narrow screens — side-by-side halves used to
          push the payment panel out of view once the bill grew long. */}
      <div className="relative w-full max-w-4xl bg-background rounded-xl shadow-2xl flex flex-col md:flex-row h-auto md:h-[620px] max-h-[92svh] overflow-y-auto md:overflow-hidden animate-in zoom-in-95">
        {/* Left: Invoice Preview */}
        <div className="w-full md:w-1/2 min-w-0 min-h-0 bg-muted/30 p-6 md:p-8 border-b md:border-b-0 md:border-r flex flex-col md:overflow-hidden">
          <div className="flex items-center gap-3 mb-8">
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt={`${branding.name} logo`} className="w-10 h-10 rounded-lg object-contain bg-card border" />
            ) : (
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center text-primary-foreground font-bold">
                {(branding.name || 'M').charAt(0)}
              </div>
            )}
            <div>
              <h3 className="font-bold text-foreground">{branding.name}</h3>
              <p className="text-xs text-muted-foreground">
                {existingInvoice?.invoice_number
                  ? `Invoice ${existingInvoice.invoice_number}`
                  : `Draft • ${format(new Date(), 'dd MMM yyyy')}`}
              </p>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col">
            <div className="mb-6">
              <p className="text-xs text-muted-foreground uppercase mb-1">Bill To</p>
              <h4 className="font-semibold text-lg">{appointment.patientName}</h4>
              {appointment.patientPhone && (
                <p className="text-sm text-muted-foreground">{appointment.patientPhone}</p>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="pb-2 font-medium">Item</th>
                  <th className="pb-2 font-medium text-right">Price</th>
                </tr>
              </thead>
              <tbody className="text-foreground">
                {loadingData ? (
                  <tr><td className="py-2 text-muted-foreground text-xs" colSpan={2}>
                    <Loader2 className="w-3 h-3 animate-spin inline mr-2" />Loading services...
                  </td></tr>
                ) : services.length > 0 ? (
                  services.map((service, idx) => (
                    <tr key={idx}>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span>{service.name}</span>
                          {services.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Remove ${service.name}`}
                              title="Remove from this bill"
                              className="text-destructive hover:opacity-80"
                              onClick={() => handleRemoveService(idx)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        {service.price <= 0 || priceDrafts[idx] !== undefined ? (
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center justify-end gap-1">
                              <span className="text-muted-foreground text-xs">₹</span>
                              <Input
                                type="number"
                                min={0}
                                step="0.01"
                                inputMode="decimal"
                                placeholder="Set price"
                                className="h-8 w-24 text-right"
                                value={priceDrafts[idx] ?? (service.price > 0 ? String(service.price) : '')}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const next = parseFloat(raw);
                                  billLinesEditedRef.current = true;
                                  setPriceDrafts((prev) => ({ ...prev, [idx]: raw }));
                                  setServices((prev) =>
                                    prev.map((s, i) =>
                                      i === idx
                                        ? { ...s, price: Number.isFinite(next) && next > 0 ? next : 0 }
                                        : s
                                    )
                                  );
                                }}
                                onBlur={() => {
                                  setPriceDrafts((prev) => {
                                    const rest = { ...prev };
                                    delete rest[idx];
                                    return rest;
                                  });
                                }}
                              />
                            </div>
                            <span className="text-[10px] text-muted-foreground">
                              No price set — applies to this bill only
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-end">
                            <div className="flex items-center gap-1">
                              {service.priceEdit ? (
                                <>
                                  <span className="font-medium">₹{service.price.toFixed(2)}</span>
                                  {service.priceEdit.listPrice !== service.price && (
                                    <span className="text-xs text-muted-foreground line-through">₹{service.priceEdit.listPrice.toFixed(2)}</span>
                                  )}
                                </>
                              ) : service.originalPrice ? (
                                <>
                                  <span className="text-scoring-excellent font-medium">₹{service.price.toFixed(2)}</span>
                                  <span className="text-xs text-muted-foreground line-through ml-1">₹{service.originalPrice.toFixed(2)}</span>
                                </>
                              ) : (
                                <span>₹{service.price.toFixed(2)}</span>
                              )}
                              {canEditLinePrices && !(service as any).packageCovered && (
                                <PriceEditPopover
                                  listPrice={service.priceEdit?.listPrice ?? service.price}
                                  taxRate={getTaxRate(lineTaxType(service))}
                                  settings={clinicSettings}
                                  editor={priceEditor}
                                  edited={!!service.priceEdit}
                                  onSave={(r) => {
                                    billLinesEditedRef.current = true;
                                    setServices((prev) => prev.map((s, i) => {
                                      if (i !== idx) return s;
                                      const prevState = s.priceEdit?.prev ?? { price: s.price, originalPrice: s.originalPrice };
                                      const listPrice = s.priceEdit?.listPrice ?? s.price;
                                      return {
                                        ...s,
                                        price: r.basePrice,
                                        originalPrice: listPrice > 0 && r.basePrice < listPrice ? listPrice : undefined,
                                        priceEdit: { listPrice, enteredPrice: r.enteredPrice, mode: r.mode, reason: r.reason,
                                          editedBy: r.editedBy, editedByName: r.editedByName, editedAt: r.editedAt, prev: prevState },
                                      };
                                    }));
                                  }}
                                  onUndo={() => setServices((prev) => prev.map((s, i) => {
                                    if (i !== idx || !s.priceEdit) return s;
                                    const { prev: p } = s.priceEdit;
                                    return { ...s, price: p.price, originalPrice: p.originalPrice, priceEdit: undefined };
                                  }))}
                                />
                              )}
                            </div>
                            {service.priceEdit && (
                              <span className="text-[10px] text-muted-foreground">
                                Edited by {service.priceEdit.editedByName} · {isNoGst ? '' : (service.priceEdit.mode === 'inclusive' ? 'Incl. GST' : 'Excl. GST')}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))

                ) : (
                  <tr><td className="py-3 text-muted-foreground" colSpan={2}>No services found</td></tr>
                )}
                {consumables.length > 0 && (
                  <>
                    <tr><td colSpan={2} className="pt-3 pb-1 text-xs text-muted-foreground font-medium">Consumables Used</td></tr>
                    {consumables.map((item, idx) => (
                      <tr key={`cons-${idx}`} className="text-xs text-muted-foreground">
                        <td className="py-1">{item.name} × {item.quantity}</td>
                        <td className="py-1 text-right">₹{item.totalCost.toFixed(2)}</td>
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
              {/* Add Items Button */}
              <tbody>
                <tr>
                  <td colSpan={2} className="pt-2">
                    {clinicId && (
                      <div className="space-y-2">
                      <BillingQuickItemPicker getItemOptions={catalog.getItemOptions} onItemSelected={handleCatalogItemSelected} />
                      <UnifiedItemPicker
                        allowedTypes={['voucher']}
                        triggerLabel="Add Package / Voucher"
                        getItemOptions={catalog.getItemOptions}
                        onItemSelected={handleCatalogItemSelected}
                        onPackageSelected={handlePackageSelected}
                        packages={(catalog.packages || []).map((p: any) => ({
                          id: p.id,
                          package_name: p.package_name,
                          selling_price: p.selling_price,
                          total_sessions: p.total_sessions,
                        }))}
                        className="text-xs"
                      />
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
              <tfoot className="border-t">
                <tr><td className="pt-3">Subtotal</td><td className="pt-3 text-right">₹{(isPackageInvoice ? effectiveTaxable : subtotal).toFixed(2)}</td></tr>
                {manualDiscount > 0 && (
                  <tr className="text-scoring-excellent">
                    <td className="py-1">Discount</td>
                    <td className="py-1 text-right">-₹{manualDiscount.toFixed(2)}</td>
                  </tr>
                )}
                {promoDiscount > 0 && (
                  <tr className="text-scoring-excellent">
                    <td className="py-1">Promo {processor.promoCodeApplied ? `(${processor.promoCodeApplied.code})` : ''}</td>
                    <td className="py-1 text-right">-₹{promoDiscount.toFixed(2)}</td>
                  </tr>
                )}
                {effectiveReverseDiscount > 0 && (
                  <tr className="text-scoring-excellent">
                    <td className="py-1">Discount (Reverse GST)</td>
                    <td className="py-1 text-right">-₹{effectiveReverseDiscount.toFixed(2)}</td>
                  </tr>
                )}
                {!isNoGst && (
                  <>
                    <tr><td className="py-1 text-muted-foreground">CGST</td><td className="py-1 text-right text-muted-foreground">₹{effectiveCgst.toFixed(2)}</td></tr>
                    <tr><td className="py-1 text-muted-foreground">SGST</td><td className="py-1 text-right text-muted-foreground">₹{effectiveSgst.toFixed(2)}</td></tr>
                  </>
                )}
                <tr className="text-lg font-bold text-foreground"><td className="pt-4">Total</td><td className="pt-4 text-right">₹{total.toFixed(2)}</td></tr>
                {existingInvoice && previouslyPaid > 0 && (
                  <>
                    <tr className="text-muted-foreground"><td className="py-1">Previously Paid</td><td className="py-1 text-right">-₹{previouslyPaid.toFixed(2)}</td></tr>
                    {paymentHistory.map((p, idx) => (
                      <tr key={`pay-${idx}`} className="text-xs text-muted-foreground">
                        <td className="py-0.5 pl-3">
                          {p.payment_date ? format(new Date(p.payment_date), 'dd MMM yyyy') : '—'} · {String(p.payment_method || '').toUpperCase()}
                          {p.is_refund ? ' (refund)' : ''}
                        </td>
                        <td className="py-0.5 text-right">₹{(Number(p.amount) || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                    {unverifiedPaid && (
                      <tr className="text-xs text-scoring-average">
                        <td className="py-0.5 pl-3" colSpan={2}>
                          Unverified — recorded on the invoice header with no matching transaction
                        </td>
                      </tr>
                    )}
                    <tr className="text-lg font-bold text-primary"><td className="pt-2">Amount Due Now</td><td className="pt-2 text-right">₹{effectiveAmountDueNow.toFixed(2)}</td></tr>
                  </>
                )}

              </tfoot>
            </table>
            </div>
          </div>
        </div>

        {/* Right: Payment Actions — Unified PaymentCollector */}
        <div className="w-full md:w-1/2 min-w-0 min-h-0 p-6 md:p-8 flex flex-col">
          <div className="flex justify-between items-center mb-6 shrink-0">
            <h2 className="text-xl font-bold">Take Payment</h2>
            <button onClick={handleClose}><X className="text-muted-foreground hover:text-foreground" /></button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {/* Package Session Indicator */}
            {planInfo && (
              <div className="p-3 bg-violet-50 dark:bg-violet-900/20 rounded-lg border border-violet-200 dark:border-violet-800 mb-4">
                <div className="flex items-center gap-2">
                  <Layers size={14} className="text-violet-600" />
                  <span className="text-sm font-medium text-violet-800 dark:text-violet-200">
                    Package Session ({planInfo.sessionNumber} of {planInfo.totalSessions})
                  </span>
                </div>
                <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">
                  Partial payment enabled by default for package sessions
                </p>
              </div>
            )}

            {/* Settled invoice — collection disabled */}
            {isFullyPaid ? (
              <div className="space-y-4 my-auto">
                <div className="p-4 rounded-lg border border-scoring-excellent/40 bg-scoring-excellent/10">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle className="h-5 w-5 text-scoring-excellent" />
                    <p className="text-base font-semibold text-foreground">
                      Invoice Settled & Paid
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {existingInvoice?.invoice_number || 'This invoice'} is settled for ₹{previouslyPaid.toFixed(2)}. Additional payment collection is disabled to prevent duplicate billing.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCompletedInvoice(existingInvoice);
                      setShowInvoice(true);
                    }}
                    className="w-full justify-center"
                  >
                    <Eye className="mr-2 h-4 w-4" /> View Full {isNoGst ? 'Receipt' : 'Tax Invoice'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCompletedInvoice(existingInvoice);
                      handlePrintReceipt();
                    }}
                    className="w-full justify-center"
                  >
                    <Printer className="mr-2 h-4 w-4" /> Print Payment Receipt
                  </Button>
                  <Button
                    variant="default"
                    onClick={() => {
                      setCompletedInvoice(existingInvoice);
                      setShowDeliveryDialog(true);
                    }}
                    className="w-full justify-center"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" /> Share via WhatsApp / Email
                  </Button>
                </div>
              </div>
            ) : (
              /* Unified Payment Collector */
              <>
              {needsPricing && (
                <div className="mb-4 p-3 rounded-lg border border-scoring-average/40 bg-scoring-average/10">
                  <p className="text-sm font-medium text-foreground">Price needed before collecting</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {unpricedServices.map((s) => s.name).join(', ')} has no price. Type the amount in the
                    Price column on the left — it applies to this bill only.
                  </p>
                </div>
              )}
              {!needsPricing && nothingToCollect && (
                <div className="mb-4 p-3 rounded-lg border border-border bg-muted">
                  <p className="text-sm font-medium text-foreground">Nothing to collect</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    This bill totals ₹0.00. Add an item or set a price to take a payment.
                  </p>
                </div>
              )}
              <PaymentCollector

                payments={processor.payments}
                onPaymentsTouched={() => { paymentsTouchedRef.current = true; }}
                amountDueNow={effectiveAmountDueNow}
                paidAmount={processor.paidAmount}
                remaining={effectiveRemaining}
                processing={processor.processing}
                allowPartialPayment={processor.allowPartialPayment}
                canSubmit={canSubmitEffective}
                promoCodeInput={processor.promoCodeInput}
                promoCodeApplied={processor.promoCodeApplied}
                validatingPromo={processor.validatingPromo}
                discountType={discountType}
                discountValue={discountValue}
                hideDiscount={isPackageInvoice}
                onDiscountTypeChange={(type) => { setDiscountEdited(true); setDiscountType(type); processor.clearPromoCode(); }}
                onDiscountValueChange={(value) => { setDiscountEdited(true); setDiscountValue(value); }}
                onAddMethod={processor.addPaymentMethod}
                onUpdateAmount={processor.updatePaymentAmount}
                onRemoveMethod={processor.removePaymentMethod}
                onUpdateReference={processor.updatePaymentReference}

                onAllowPartialChange={processor.setAllowPartialPayment}
                onPromoCodeChange={processor.setPromoCodeInput}
                onValidatePromo={() => processor.validatePromoCode(subtotal)}
                onClearPromo={processor.clearPromoCode}
                onSubmit={handlePayment}
                hideSubmitButton
                availableMethods={['cash', 'card', 'upi', 'points'] as PaymentMethod[]}
                submitLabel={
                  processor.allowPartialPayment && effectiveRemaining > 0.01
                    ? `Collect ₹${processor.paidAmount.toFixed(2)} (Partial)`
                    : `Collect ₹${(processor.paidAmount > 0 ? processor.paidAmount : effectiveAmountDueNow).toFixed(2)}`
                }
                extraSlot={
                  <div className="space-y-3">
                    <FinalAmountField
                      value={finalAmountOverride}
                      defaultAmount={baseTotal}
                      onChange={setFinalAmountOverride}
                      reverseDiscount={effectiveReverseDiscount}
                      taxableAmount={effectiveTaxable}
                      taxAmount={effectiveTax}
                      compact
                      settleAmount={previouslyPaid + processor.paidAmount}
                      onSettleAtCollected={() =>
                        setFinalAmountOverride(
                          Math.round((previouslyPaid + processor.paidAmount) * 100) / 100
                        )
                      }
                    />
                    <TipBlock
                      subtotal={subtotal}
                      tipAmount={tipAmount}
                      tipDistribution={tipDistribution}
                      onTipAmountChange={setTipAmount}
                      onTipDistributionChange={setTipDistribution}
                    />
                    <CheckoutOptionsBlock
                      sendEmail={sendEmail}
                      sendSms={sendSms}
                      note={invoiceNote}
                      onSendEmailChange={setSendEmail}
                      onSendSmsChange={setSendSms}
                      onNoteChange={setInvoiceNote}
                      patientHasEmail={!!(appointment as any).patientEmail}
                      patientHasPhone={!!appointment.patientPhone}
                    />
                  </div>
                }
              />
              </>
            )}

          </div>

          {/* Non-shrinking footer: overpayment warning + action buttons stay visible at all times */}
          <div className="shrink-0 pt-3 space-y-2">
            {!isFullyPaid && isOverpaid && (
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg border border-destructive/40 bg-destructive/10 text-xs text-destructive">
                <span>Entered amount exceeds the amount due by ₹{overpaidBy.toFixed(2)}.</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs shrink-0"
                  onClick={() => processor.setInitialAmount(effectiveAmountDueNow)}
                >
                  Reset to ₹{effectiveAmountDueNow.toFixed(2)}
                </Button>
              </div>
            )}

            {!isFullyPaid && (
              <Button
                onClick={handlePayment}
                disabled={!canSubmitEffective || isOverpaid}
                className="w-full bg-green-600 hover:bg-green-700 text-white py-6 rounded-xl font-bold text-lg shadow-lg"
                size="lg"
              >
                {processor.processing ? (
                  <><Loader2 className="mr-2 animate-spin h-5 w-5" /> Processing...</>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-5 w-5" />
                    {processor.allowPartialPayment && effectiveRemaining > 0.01
                      ? `Collect ₹${processor.paidAmount.toFixed(2)} (Partial)`
                      : `Collect ₹${(processor.paidAmount > 0 ? processor.paidAmount : effectiveAmountDueNow).toFixed(2)}`}
                  </>
                )}
              </Button>
            )}

            {/* View Invoice Button */}
            {completedInvoice && (
              <Button variant="outline" onClick={() => setShowInvoice(true)} className="w-full">
                <Eye className="mr-2 h-4 w-4" /> View Invoice
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Invoice View Dialog */}
      {showInvoice && completedInvoice && (
        <InvoiceViewDialog
          open={showInvoice}
          onClose={() => setShowInvoice(false)}
          invoice={completedInvoice}
          clinic={branding}
          canEdit={true}
          onInvoiceUpdated={() => setShowInvoice(false)}
        />
      )}

      {/* Invoice Delivery Dialog */}
      <Dialog
        open={showDeliveryDialog}
        onOpenChange={(open) => {
          if (!open && completedInvoice) { handleSkipDelivery(); return; }
          setShowDeliveryDialog(open);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              {completedInvoice?.status === 'partially_paid' ? 'Partial Payment Recorded' : 'Payment Successful'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            {completedInvoice?.status === 'partially_paid' && (
              <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  Balance Remaining: ₹{(completedInvoice?.balance_amount || 0).toFixed(2)}
                </p>
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">This invoice is marked as partially paid.</p>
              </div>
            )}

            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Invoice language</span>
              <DocLanguageSelect value={docLang} onChange={setDocLang} />
            </div>
            <div className="grid grid-cols-2 gap-2 mb-4">
              <Button variant="outline" onClick={handlePrintReceipt} disabled={printingReceipt} className="flex items-center gap-2">
                <Printer className="h-4 w-4" />Print {documentLabel}
              </Button>
              <Button variant="outline" onClick={handleDownloadReceipt} className="flex items-center gap-2">
                <Download className="h-4 w-4" />Download PDF
              </Button>
            </div>

            <p className="text-sm text-muted-foreground mb-4">Send invoice to {appointment.patientName}?</p>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <MessageCircle className="h-5 w-5 text-green-600" />
                  <div><p className="font-medium">WhatsApp</p><p className="text-xs text-muted-foreground">{appointment.patientPhone || 'No phone'}</p></div>
                </div>
                <Switch 
                  checked={deliveryChannels.includes('whatsapp')}
                  onCheckedChange={(checked) => setDeliveryChannels(prev => checked ? [...prev, 'whatsapp'] : prev.filter(c => c !== 'whatsapp'))}
                />
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-blue-600" />
                  <div><p className="font-medium">Email</p><p className="text-xs text-muted-foreground">Patient email</p></div>
                </div>
                <Switch 
                  checked={deliveryChannels.includes('email')}
                  onCheckedChange={(checked) => setDeliveryChannels(prev => checked ? [...prev, 'email'] : prev.filter(c => c !== 'email'))}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={handleSkipDelivery} className="flex-1">Skip</Button>
            <Button onClick={handleSendInvoice} disabled={sendingInvoice || deliveryChannels.length === 0} className="flex-1">
              {sendingInvoice ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send Invoice
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
