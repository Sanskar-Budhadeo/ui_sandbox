/**
 * QuickCollectSheet
 * Right-side sheet to collect a payment against an unpaid / partially-paid invoice.
 * Mirrors the QuickInvoiceSheet shell used by the calendar header.
 */
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, Banknote, CreditCard, Smartphone, CheckCircle, ChevronLeft, ExternalLink, Plus, Trash2, Minus, Pill, ShoppingBag, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';
import { PaymentStatusOverlay } from './PaymentStatusOverlay';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { FinalAmountField } from '@/components/billing/FinalAmountField';
import { isSettled, snapTotalToPaid, applyReverseGstFromBlend } from '@/components/billing/applyReverseGst';
import { logSettlementAudit } from '@/components/billing/settlementAudit';
import { needsReconcile, reconcileInvoiceIfNeeded } from '@/components/billing/reconcileInvoice';
import { collectInvoicePayment, collectInvoiceWithOtc } from '@/lib/billing/collectInvoicePayment';
import { deductInvoiceStock } from '@/components/billing/core/deductInvoiceStock';
import { isFinalizedInvoice } from '@/lib/billing/invoiceSettlement';
import { printPaymentReceipt } from '@/lib/billing/printPaymentReceipt';
import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { packageAmountToCollect } from '@/lib/billing/packageSettlement';
import { RedeemSessionDialog } from '@/components/patient-profile/tabs/PackagesTab';
import { EditPaymentDialog, type EditablePayment } from './EditPaymentDialog';
import { TextToPayDialog } from '@/staff/components/billing/TextToPayDialog';
import { QuickOtcProductPicker, type OtcProductOption } from './QuickOtcProductPicker';
import { insertStockTransactionSafe } from '@/components/inventory/core/insertStockTransactionSafe';

export interface QuickOtcLineItem {
  id: string; // inventory_item_id
  item_name: string;
  item_category: string;
  unit_price: number;
  quantity: number;
  tax_percent: number;
  tax_amount: number;
  subtotal: number;
  total_amount: number;
  current_stock: number;
  hsn_code?: string;
}

interface QuickCollectSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCollected?: () => void;
  openBillingHubHref?: string;
  /** Optional: pre-filter open invoices to a single patient. */
  patientId?: string;
  /** Clinic supplied by the caller, including reception without a doctor profile. */
  clinicId?: string;
  /** Open the exact invoice without asking the user to find it again. */
  invoiceId?: string;
  finalPackageSettlement?: boolean;
  className?: string;
  overlayClassName?: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  invoice_date: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  patient_id: string;
  clinic_id: string;
  taxable_amount?: number | null;
  tax_amount?: number | null;
  subtotal?: number | null;
  discount_amount?: number | null;
  patient?: { full_name: string; phone: string | null } | null;
}

export const QuickCollectSheet: React.FC<QuickCollectSheetProps> = ({
  open,
  onOpenChange,
  onCollected,
  openBillingHubHref,
  patientId,
  clinicId: clinicIdProp,
  invoiceId,
  finalPackageSettlement = false,
  className,
  overlayClassName,
}) => {
  const { clinic } = useClinic();
  const clinicId = clinicIdProp || clinic?.id;
  const permissions = useClinicActionPermissions(clinicId);
  const qc = useQueryClient();
  const location = useLocation();
  const billingHref = openBillingHubHref || (location.pathname.startsWith('/staff') ? '/staff/billing' : location.pathname.startsWith('/doctor') ? '/doctor/billing' : '/clinic-admin/billing-hub');
  const collectionId = useRef(crypto.randomUUID());
  const [search, setSearch] = useState('');
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  type PayMethod = 'cash' | 'card' | 'upi';
  const [splits, setSplits] = useState<{ method: PayMethod; amount: number }[]>([{ method: 'cash', amount: 0 }]);
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState<{ amount: number; note: string } | null>(null);
  useEffect(() => { if (open) { setDone(null); setSelected(null); collectionId.current = crypto.randomUUID(); } }, [open, invoiceId, clinicId, patientId]);
  const [finalAmountOverride, setFinalAmountOverride] = useState<number | null>(null);
  const [installments, setInstallments] = useState<any[]>([]);
  const [packageInfo, setPackageInfo] = useState<any>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState(false);
  const [detailsKey, setDetailsKey] = useState(0);
  const [pastPayments, setPastPayments] = useState<any[]>([]);
  const [editingPayment, setEditingPayment] = useState<EditablePayment | null>(null);
  const [bookPackage, setBookPackage] = useState<any>(null);
  const [textToPayOpen, setTextToPayOpen] = useState(false);
  const [collectFullBalance, setCollectFullBalance] = useState(false);
  useEffect(() => { setCollectFullBalance(false); }, [selected?.id, open]);

  // OTC Medicine & Product Shortcut State (Phase 9 & Phase 6)
  const [otcItems, setOtcItems] = useState<QuickOtcLineItem[]>([]);
  const [otcPickerOpen, setOtcPickerOpen] = useState(false);
  const [pharmacyConfig, setPharmacyConfig] = useState<{
    is_separate_entity: boolean;
    pharmacy_business_name?: string | null;
    pharmacy_gstin?: string | null;
    invoice_prefix?: string | null;
    financial_account_id?: string | null;
  } | null>(null);

  // Reset OTC items on invoice switch or close
  useEffect(() => {
    setOtcItems([]);
  }, [selected?.id, open]);

  // Load pharmacy configuration for the clinic/branch using tenant-checked non-admin RPC
  useEffect(() => {
    if (!open || !clinicId) return;
    let active = true;
    if (typeof (supabase as any)?.rpc === 'function') {
      Promise.resolve(supabase
        .rpc('get_pharmacy_entity_status', {
          p_clinic_id: clinicId,
          p_branch_id: (selected as any)?.branch_id || null,
        }))
        .then(({ data, error }) => {
          if (active && data) {
            setPharmacyConfig(data as any);
          } else if (active && error) {
            // Fall back gracefully to Option A (same entity)
            setPharmacyConfig({ is_separate_entity: false });
          }
        })
        .catch(() => {
          if (active) setPharmacyConfig({ is_separate_entity: false });
        });
    } else {
      setPharmacyConfig({ is_separate_entity: false });
    }
    return () => {
      active = false;
    };
  }, [open, clinicId, (selected as any)?.branch_id]);

  // Handlers for OTC line items
  const handleAddOtcProduct = (prod: OtcProductOption) => {
    setOtcItems((prev) => {
      const existing = prev.find((i) => i.id === prod.id);
      if (existing) {
        // Increment quantity
        const nextQty = existing.quantity + 1;
        const lineSub = nextQty * existing.unit_price;
        const lineTax = (lineSub * existing.tax_percent) / 100;
        return prev.map((i) =>
          i.id === prod.id
            ? {
                ...i,
                quantity: nextQty,
                subtotal: Math.round(lineSub * 100) / 100,
                tax_amount: Math.round(lineTax * 100) / 100,
                total_amount: Math.round((lineSub + lineTax) * 100) / 100,
              }
            : i
        );
      }

      // Add new item
      const qty = 1;
      const rate = prod.gst_percent ?? 12;
      const lineSub = prod.selling_price * qty;
      const lineTax = (lineSub * rate) / 100;
      const newItem: QuickOtcLineItem = {
        id: prod.id,
        item_name: prod.item_name,
        item_category: prod.item_category,
        unit_price: prod.selling_price,
        quantity: qty,
        tax_percent: rate,
        subtotal: Math.round(lineSub * 100) / 100,
        tax_amount: Math.round(lineTax * 100) / 100,
        total_amount: Math.round((lineSub + lineTax) * 100) / 100,
        current_stock: prod.current_stock,
        hsn_code: prod.hsn_code,
      };
      return [...prev, newItem];
    });
    toast.success(`Added ${prod.item_name}`);
  };

  const handleUpdateOtcQty = (id: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveOtcItem(id);
      return;
    }
    setOtcItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const lineSub = newQty * i.unit_price;
        const lineTax = (lineSub * i.tax_percent) / 100;
        return {
          ...i,
          quantity: newQty,
          subtotal: Math.round(lineSub * 100) / 100,
          tax_amount: Math.round(lineTax * 100) / 100,
          total_amount: Math.round((lineSub + lineTax) * 100) / 100,
        };
      })
    );
  };

  const handleRemoveOtcItem = (id: string) => {
    setOtcItems((prev) => prev.filter((i) => i.id !== id));
  };
  useEffect(() => {
    setInstallments([]); setPackageInfo(null); setPastPayments([]); setDetailsError(false);
    if (!open || !selected || !clinicId) return;
    let active = true;
    setDetailsLoading(true);
    Promise.all([
      supabase.from('patient_package_installments').select('*').eq('invoice_id', selected.id).eq('clinic_id', clinicId).order('installment_no'),
      supabase.from('patient_packages').select('*, treatment_packages(package_name)').eq('invoice_id', selected.id).eq('clinic_id', clinicId).maybeSingle(),
      supabase.from('payments').select('*').eq('invoice_id', selected.id).eq('clinic_id', clinicId).order('created_at'),
    ]).then(([schedule, pkg, payments]) => {
      if (!active) return;
      if (schedule.error || pkg.error || payments.error) { setDetailsError(true); return; }
      setInstallments(schedule.data || []); setPackageInfo(pkg.data); setPastPayments(payments.data || []);
    }).catch(() => { if (active) setDetailsError(true); }).finally(() => { if (active) setDetailsLoading(false); });
    return () => { active = false; };
  }, [open, selected?.id, clinicId, detailsKey]);

  // Load unpaid invoices when sheet opens / search changes
  useEffect(() => {
    if (!open || !clinicId || selected) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setInvoices([]);
    const t = setTimeout(async () => {
      try {
      let q = supabase
        .from('invoices')
        .select('id, invoice_number, invoice_date, total_amount, paid_amount, status, patient_id, clinic_id, taxable_amount, tax_amount, subtotal, discount_amount, patient:profiles!invoices_patient_id_fkey(full_name, phone)')
        .eq('clinic_id', clinicId)
        .order('invoice_date', { ascending: false })
        .limit(25);

      if (patientId) {
        q = q.eq('patient_id', patientId);
      }
      if (invoiceId) q = q.eq('id', invoiceId);
      else q = q.in('status', ['pending', 'partially_paid', 'unpaid', 'sent']);

      if (search.trim()) {
        q = q.or(`invoice_number.ilike.%${search.trim()}%`);
      }

      const { data, error } = await q;
      if (cancelled) return;
      if (error) {
        throw error;
      } else {
        const all = (data as any[] | null) ?? [];
        // Self-heal rows whose "balance" is only GST rounding drift so they stop
        // showing up as collectable.
        const healedIds = new Set<string>();
        for (const row of all) {
          if (needsReconcile(row)) {
            const res = await reconcileInvoiceIfNeeded(row, clinicId, 'quick_collect_sheet');
            if (res.reconciled && (res.finalBalance ?? 0) <= 0) healedIds.add(row.id);
          }
        }
        const rows = all.filter(
          (r) => r.status !== 'cancelled' && (invoiceId || (!healedIds.has(r.id) && (r.total_amount || 0) - (r.paid_amount || 0) > 0.001))
        );
        if (!cancelled) {
          setInvoices(rows as InvoiceRow[]);
          if (invoiceId && rows[0]) setSelected(rows[0] as InvoiceRow);
        }
      }
      } catch (error) {
        if (!cancelled) setLoadError('Unable to load unpaid invoices. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, clinicId, patientId, invoiceId, search, selected, retryKey]);

  // Reset when closed
  useEffect(() => {
    if (!open) {
      setSelected(null);
      setSearch('');
      setSplits([{ method: 'cash', amount: 0 }]);
      setFinalAmountOverride(null);
    }
  }, [open]);

  // Reset override when switching invoices
  useEffect(() => {
    setFinalAmountOverride(null);
  }, [selected?.id]);

  const reverseGst = useMemo(() => {
    if (!selected || finalAmountOverride === null) return null;
    return applyReverseGstFromBlend(
      Number(selected.taxable_amount || selected.subtotal || 0),
      Number(selected.tax_amount || 0),
      finalAmountOverride
    );
  }, [selected, finalAmountOverride]);

  const effectiveInvoiceTotal = reverseGst ? reverseGst.total : Number(selected?.total_amount || 0);

  const balanceAmount = useMemo(() => {
    if (!selected || isFinalizedInvoice(selected)) return 0;
    return Math.max(0, effectiveInvoiceTotal - (selected.paid_amount || 0));
  }, [selected, effectiveInvoiceTotal]);

  // Suggested amount: due installments; if none due yet, the next unpaid installment; final settlement = full balance.
  const suggestedAmount = useMemo(() => {
    if (!installments.length || finalPackageSettlement) return balanceAmount;
    const due = packageAmountToCollect(installments, format(new Date(), 'yyyy-MM-dd'), false);
    if (due > 0) return Math.min(balanceAmount, due);
    const next = [...installments].sort((a: any, b: any) => String(a.due_date).localeCompare(String(b.due_date)))
      .find((r: any) => Number(r.amount) - Number(r.paid_amount || 0) > 0.001);
    const nextOwed = next ? Math.max(0, Number(next.amount) - Number(next.paid_amount || 0)) : balanceAmount;
    return Math.min(balanceAmount, Math.round(nextOwed * 100) / 100);
  }, [installments, finalPackageSettlement, balanceAmount]);
  // Live OTC totals
  const otcTotal = useMemo(
    () => Math.round(otcItems.reduce((acc, it) => acc + it.total_amount, 0) * 100) / 100,
    [otcItems]
  );
  const otcSubtotal = useMemo(
    () => Math.round(otcItems.reduce((acc, it) => acc + it.subtotal, 0) * 100) / 100,
    [otcItems]
  );
  const otcTax = useMemo(
    () => Math.round(otcItems.reduce((acc, it) => acc + it.tax_amount, 0) * 100) / 100,
    [otcItems]
  );

  // Installments remain the default; early full settlement requires an explicit choice.
  // When OTC items are added, their total is automatically combined into the collectible amount.
  const baseCollectible = collectFullBalance ? balanceAmount : suggestedAmount;
  const collectibleAmount = Math.round((baseCollectible + otcTotal) * 100) / 100;
  useEffect(() => {
    if (selected) setSplits([{ method: 'cash', amount: collectibleAmount }]);
  }, [selected?.id, collectibleAmount]);

  const paymentAmount = useMemo(
    () => Math.round(splits.reduce((s, x) => s + (x.amount || 0), 0) * 100) / 100,
    [splits],
  );

  // Tap a method to add it (gets the remaining amount) or remove it (min one line)
  const toggleMethod = (m: PayMethod) => {
    setSplits(prev => {
      if (prev.some(s => s.method === m)) {
        return prev.length > 1 ? prev.filter(s => s.method !== m) : prev;
      }
      const used = prev.reduce((s, x) => s + (x.amount || 0), 0);
      return [...prev, { method: m, amount: Math.max(0, Math.round((collectibleAmount - used) * 100) / 100) }];
    });
  };
  const setSplitAmount = (m: PayMethod, amount: number) =>
    setSplits(prev => prev.map(s => (s.method === m ? { ...s, amount } : s)));

  const handleCollect = async () => {
    if (!selected || processing || done || detailsLoading || detailsError) return;
    if (!permissions.canCreateInvoice) { toast.error('You do not have permission to collect payments'); return; }
    if (paymentAmount <= 0 || paymentAmount > collectibleAmount + 0.001) {
      toast.error('Invalid payment amount');
      return;
    }
    setProcessing(true);
    try {
      const lines = splits.filter(s => s.amount > 0);
      const patch: Record<string, number> = {};
      const r2 = (n: number) => Math.round(n * 100) / 100;

      if (reverseGst) {
        Object.assign(patch, {
          total_amount: r2(reverseGst.total), taxable_amount: r2(reverseGst.taxableAmount),
          tax_amount: r2(reverseGst.taxAmount), cgst_total: r2(reverseGst.cgst), sgst_total: r2(reverseGst.sgst),
          igst_total: r2(reverseGst.igst || 0), discount_amount: r2(Number(selected.discount_amount || 0) + reverseGst.reverseDiscount),
        });
      }
      // The saved seller configuration and both payment writes are resolved in one transaction.
      const result = otcItems.length
        ? await collectInvoiceWithOtc(selected.id, lines, collectionId.current, patch, otcItems.map(item => ({
            item_type: 'product', item_name: item.item_name, quantity: item.quantity,
            unit_price: item.unit_price, tax_percent: item.tax_percent, tax_amount: item.tax_amount,
            cgst_amount: r2(item.tax_amount / 2), sgst_amount: r2(item.tax_amount - r2(item.tax_amount / 2)), igst_amount: 0,
            total_amount: item.total_amount, ref_id: item.id, inventory_item_id: item.id, hsn_code: item.hsn_code || null,
          })), baseCollectible)
        : await collectInvoicePayment(selected.id, lines, collectionId.current, patch);
      const receipt = result as any;
      const newPaid = Number(receipt?.paid_amount ?? Number(selected.paid_amount || 0) + paymentAmount);
      const storedTotal = Number(receipt?.total_amount ?? effectiveInvoiceTotal + otcTotal);
      const newStatus = receipt?.status || (isSettled(storedTotal, newPaid) ? 'paid' : 'partially_paid');
      if (!isFinalizedInvoice(selected) && (receipt?.invoice_status || newStatus) === 'paid') {
        await deductInvoiceStock(selected.id, selected.clinic_id, selected.invoice_number);
      }
      if (receipt?.otc_invoice_id && receipt.otc_status === 'paid') {
        await deductInvoiceStock(receipt.otc_invoice_id, selected.clinic_id);
      }

      void logSettlementAudit({
        clinicId: selected.clinic_id,
        invoiceId: selected.id,
        invoiceNumber: selected.invoice_number,
        patientId: (selected as any).patient_id,
        action: reverseGst ? 'settle_override' : 'payment_recorded',
        source: 'quick_collect_sheet',
        originalTotal: Number(selected.total_amount || 0),
        originalTaxable: Number((selected as any).taxable_amount || (selected as any).subtotal || 0),
        originalTax: Number(selected.tax_amount || 0),
        originalDiscount: Number(selected.discount_amount || 0),
        previouslyPaid: Number(selected.paid_amount || 0),
        collectedAmount: paymentAmount,
        settleAmount: finalAmountOverride,
        recalc: reverseGst,
        snappedTotal: storedTotal,
        finalPaid: newPaid,
        paymentStatus: newStatus,
        paymentMethods: lines.map(s => ({ method: s.method, amount: s.amount })),
      });

      setDone({ amount: paymentAmount, note: newStatus === 'paid' ? 'Invoice fully paid' : `₹${(collectibleAmount - paymentAmount).toFixed(2)} balance remaining` });
      const { data: savedSchedule } = await supabase.from('patient_package_installments').select('*').eq('invoice_id', selected.id).eq('clinic_id', selected.clinic_id).order('installment_no');
      if (savedSchedule) setInstallments(savedSchedule);
      void qc.invalidateQueries();
      if (newStatus === 'paid') void supabase.functions.invoke('post-invoice-commissions', { body: { invoice_id: selected.id, run_type: 'invoice_finalize' } }).catch(() => undefined);
      toast.success(newStatus === 'paid' ? 'Payment complete' : `₹${(collectibleAmount - paymentAmount).toFixed(2)} balance remaining`);
      setOtcItems([]);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || 'Payment failed');
    } finally {
      setProcessing(false);
    }
  };

  const paymentIcons = { cash: Banknote, card: CreditCard, upi: Smartphone };

  return (
    <>
    <Sheet open={open} onOpenChange={(o) => { if (processing) return; if (!o && done) onCollected?.(); onOpenChange(o); }}>
      <SheetContent side="right" className={cn("w-full sm:max-w-lg p-0 flex flex-col overflow-hidden z-popup", className)} overlayClassName={cn("z-popup", overlayClassName)}>
        <PaymentStatusOverlay phase={processing ? 'processing' : done ? 'done' : 'idle'} amount={done?.amount} note={done?.note}
          onPrintReceipt={done && selected ? () => {
            if (!printPaymentReceipt({ patientName: selected.patient?.full_name, invoiceNumber: selected.invoice_number, packageName: packageInfo?.treatment_packages?.package_name, amount: done.amount, note: done.note, schedule: installments })) toast.error('Allow pop-ups to print the receipt');
          } : undefined}
          onDone={() => { onCollected?.(); onOpenChange(false); }} />
        {done && packageInfo?.status === 'active' && packageInfo.sessions_remaining > 0 && (
          <Button className="absolute bottom-8 left-6 right-6 z-50" variant="outline" onClick={() => setBookPackage({ ...packageInfo, package_name: packageInfo.treatment_packages?.package_name, package_id_ref: packageInfo.package_id })}>
            Book next session ({packageInfo.sessions_used + 1} of {packageInfo.total_sessions})
          </Button>
        )}
        <SheetHeader className="px-6 py-4 border-b">
          <SheetTitle className="flex items-center gap-2 text-base">
            {selected && (
              <button onClick={() => setSelected(null)} className="hover:bg-muted rounded p-1 -ml-1">
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            Collect Payment
          </SheetTitle>
          <SheetDescription className="text-xs">
            {selected ? 'Record payment against this invoice.' : 'Pick an unpaid invoice to collect.'}
          </SheetDescription>
        </SheetHeader>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4">
          {!selected ? (
            <>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search invoice number…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-1.5 p-2 rounded-lg bg-primary/5 border border-primary/20 text-[11px] text-muted-foreground">
                <Pill className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>
                  Select an invoice below to record payment and add <strong>OTC Medicines &amp; Products</strong> with 1-click.
                </span>
              </div>

              {!clinicId ? (
                <p role="alert" className="text-sm text-destructive text-center py-10">Clinic unavailable. Close this window and reopen it once your clinic has loaded.</p>
              ) : loadError ? (
                <div className="text-center py-10 space-y-3">
                  <p role="alert" className="text-sm text-destructive">{loadError}</p>
                  <Button variant="outline" onClick={() => setRetryKey(k => k + 1)}>Try again</Button>
                </div>
              ) : loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : invoices.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-10">
                  No unpaid invoices found.
                </p>
              ) : (
                <ul className="space-y-2">
                  {invoices.map((inv) => {
                    const bal = (inv.total_amount || 0) - (inv.paid_amount || 0);
                    return (
                      <li key={inv.id}>
                        <button
                          onClick={() => setSelected(inv)}
                          className="w-full text-left p-3 rounded-lg border border-border hover:border-primary/40 hover:bg-muted/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-medium text-sm truncate">{inv.patient?.full_name || 'Patient'}</div>
                              <div className="text-xs text-muted-foreground truncate">
                                {inv.invoice_number} · {format(new Date(inv.invoice_date), 'dd MMM yyyy')}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-semibold text-amber-600">₹{bal.toFixed(2)}</div>
                              <Badge variant="secondary" className="text-[10px] mt-0.5 capitalize">{inv.status.replace('_', ' ')}</Badge>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Invoice</span>
                  <span className="font-medium">{selected.invoice_number}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Patient</span>
                  <span className="font-medium">{selected.patient?.full_name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-medium">₹{effectiveInvoiceTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Already Paid</span>
                  <span className="font-medium text-scoring-excellent">₹{(selected.paid_amount || 0).toFixed(2)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span className="text-amber-600">Balance Due</span>
                  <span className="text-amber-600">₹{balanceAmount.toFixed(2)}</span>
                </div>
              </div>

              <FinalAmountField
                value={finalAmountOverride}
                defaultAmount={Number(selected.total_amount || 0)}
                onChange={setFinalAmountOverride}
                reverseDiscount={reverseGst?.reverseDiscount || 0}
                taxableAmount={reverseGst?.taxableAmount || 0}
                taxAmount={reverseGst?.taxAmount || 0}
                compact
                disabled={!permissions.canEditInvoice || installments.length > 0 || isFinalizedInvoice(selected)}
                hint="Change to adjust invoice total — GST & discount auto-recalculate."
              />
              <Button variant="outline" size="sm" onClick={() => setTextToPayOpen(true)}>Send Text-to-Pay / WhatsApp Payment Link</Button>
              {detailsLoading && <p className="text-sm text-muted-foreground">Loading payment history…</p>}
              {detailsError && <div role="alert" className="text-sm text-destructive">Unable to verify installments. <Button variant="outline" size="sm" onClick={() => setDetailsKey(k => k + 1)}>Try again</Button></div>}
              {installments.length > 0 && <p className="text-sm text-primary">{finalPackageSettlement ? 'Final package settlement' : 'Installment suggested'}: ₹{suggestedAmount.toFixed(2)}</p>}
              {installments.length > 0 && !finalPackageSettlement && (
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="collect-full-balance">Collect full balance</Label>
                  <Switch id="collect-full-balance" checked={collectFullBalance} onCheckedChange={setCollectFullBalance} />
                </div>
              )}
              {pastPayments.map(p => <div key={p.id} className="flex items-center justify-between gap-2 text-sm border-b py-2">
                <span>₹{Number(p.amount).toFixed(2)} · {p.payment_method}</span>
                <div className="flex gap-1">
                  {!p.is_refund && <Button variant="ghost" size="sm" onClick={() => printPaymentReceipt({ patientName: selected.patient?.full_name, invoiceNumber: selected.invoice_number, amount: Number(p.amount), note: p.payment_method })}>Receipt</Button>}
                  {permissions.canEditInvoice && <Button variant="ghost" size="sm" onClick={() => setEditingPayment(p)}>Edit</Button>}
                </div>
              </div>)}

              {/* OTC Medicine & Product Shortcut (Phase 9 & Phase 6) */}
              <div className="rounded-lg border bg-card p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Pill className="w-4 h-4 text-primary" />
                    <span className="text-xs font-semibold">OTC Medicines & Products</span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/5"
                    onClick={() => setOtcPickerOpen(true)}
                    disabled={!permissions.canCreateInvoice}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add OTC Product
                  </Button>
                </div>

                {/* Option A vs Option B GSTIN Entity Indicator */}
                {otcItems.length > 0 && (
                  <div className="text-[11px] p-2 rounded bg-muted/60 flex items-start gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                    <div>
                      {pharmacyConfig?.is_separate_entity ? (
                        <span>
                          <strong>Option B (Different GSTIN):</strong> Billed under{' '}
                          <strong>{pharmacyConfig.pharmacy_business_name || 'Pharmacy Entity'}</strong>{' '}
                          (GSTIN: {pharmacyConfig.pharmacy_gstin || 'Configured'}) as a separate cross-linked invoice.
                        </span>
                      ) : (
                        <span>
                          <strong>Option A (Same GSTIN):</strong> Billed under clinic legal entity on this invoice.
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* OTC items list */}
                {otcItems.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground italic">
                    No OTC items added yet. Click &quot;Add OTC Product&quot; to include dispensary items in this collection.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {otcItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs p-2 rounded bg-muted/30 border border-border/50"
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <div className="font-medium truncate">{item.item_name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            ₹{item.unit_price.toFixed(2)} · GST {item.tax_percent}%
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center border rounded bg-background h-7">
                            <button
                              type="button"
                              onClick={() => handleUpdateOtcQty(item.id, item.quantity - 1)}
                              className="px-1.5 h-full hover:bg-muted text-muted-foreground"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 font-mono text-xs">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => handleUpdateOtcQty(item.id, item.quantity + 1)}
                              className="px-1.5 h-full hover:bg-muted text-muted-foreground"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="font-semibold w-16 text-right">
                            ₹{item.total_amount.toFixed(2)}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveOtcItem(item.id)}
                            className="text-muted-foreground hover:text-destructive p-1 rounded"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="flex justify-between text-xs pt-1 border-t font-medium">
                      <span className="text-muted-foreground">OTC Total (incl. GST):</span>
                      <span className="text-foreground font-semibold">₹{otcTotal.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <Label className="text-sm mb-1 block">Payment Method</Label>
                <p className="text-xs text-muted-foreground mb-2">Tap more than one to split, e.g. part Cash + part UPI. Tap again to remove.</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['cash', 'card', 'upi'] as const).map((m) => {
                    const Icon = paymentIcons[m];
                    const active = splits.some(s => s.method === m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMethod(m)}
                        className={cn(
                          'py-3 px-4 rounded-lg border text-sm font-medium transition-all flex flex-col items-center gap-1',
                          active
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary'
                            : 'border-border hover:border-muted-foreground'
                        )}
                      >
                        <Icon size={18} />
                        <span className="uppercase text-xs">{m}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm block">{splits.length > 1 ? 'Payment Split' : 'Payment Amount'}</Label>
                {splits.map((s) => (
                  <div key={s.method} className="flex items-center gap-2">
                    {splits.length > 1 && <span className="w-12 text-xs font-medium uppercase text-muted-foreground">{s.method}</span>}
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-2.5 text-muted-foreground">₹</span>
                      <Input
                        type="number"
                        aria-label={`${s.method} amount`}
                        className="pl-7 text-lg font-semibold"
                        value={s.amount || ''}
                        onChange={(e) => setSplitAmount(s.method, parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  {splits.length > 1 && <>Total ₹{paymentAmount.toFixed(2)} · </>}Max: ₹{collectibleAmount.toFixed(2)}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-3 flex items-center justify-between gap-2">
          <Link
            to={billingHref}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3" /> Open Billing Hub
          </Link>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {selected && !done && (
              <Button
                size="sm"
                onClick={handleCollect}
                disabled={!permissions.canCreateInvoice || detailsLoading || detailsError || processing || paymentAmount <= 0 || paymentAmount > collectibleAmount + 0.001}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {processing ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing…</>
                ) : (
                  <><CheckCircle className="mr-2 h-4 w-4" /> Collect ₹{paymentAmount.toFixed(2)}</>
                )}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
    <EditPaymentDialog open={!!editingPayment} onOpenChange={(o) => { if (!o) setEditingPayment(null); }} payment={editingPayment} onSaved={() => { setEditingPayment(null); setSelected(null); setRetryKey(k => k + 1); void qc.invalidateQueries(); }} />
    {selected && <TextToPayDialog open={textToPayOpen} onOpenChange={setTextToPayOpen} invoice={{ ...selected, patient_name: selected.patient?.full_name }} />}
    {clinicId && (
      <QuickOtcProductPicker
        open={otcPickerOpen}
        onOpenChange={setOtcPickerOpen}
        clinicId={clinicId}
        branchId={(selected as any)?.branch_id || null}
        onSelectProduct={handleAddOtcProduct}
        selectedIds={otcItems.map((i) => i.id)}
      />
    )}
    {bookPackage && <RedeemSessionDialog pkg={bookPackage} patientId={bookPackage.patient_id} open onOpenChange={(o) => { if (!o) setBookPackage(null); }} onDone={() => { setBookPackage(null); onCollected?.(); onOpenChange(false); }} />}
    </>
  );
};

export default QuickCollectSheet;
