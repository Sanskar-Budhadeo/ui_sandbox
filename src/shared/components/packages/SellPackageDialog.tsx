import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import { withCheckoutBenefits } from '@/lib/billing/checkoutBenefits';
import { requirePackageAmounts } from '@/lib/billing/packageSaleValidation';
import { useState, useEffect, useMemo, useRef } from "react";
import { printPaymentReceipt } from "@/lib/billing/printPaymentReceipt";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Loader2, Package, Search, Users, UserCheck, CalendarClock, Plus, Trash2 } from "lucide-react";
import { searchMyClinicPatients } from "@/lib/patients/searchClinicPatients";
import { AiSalesInsightsPanel } from "@/components/ai/AiSalesInsightsPanel";
import { StaffPicker } from "@/components/staff/StaffPicker";
import { CouponApplyBlock } from "@/components/billing/CouponApplyBlock";
import { InlineWalletRedemption } from "@/components/billing/InlineWalletRedemption";
import { InlineVoucherRedemption, VoucherRedeemSelection } from "@/components/billing/InlineVoucherRedemption";
import { InlineGiftCardRedemption, GiftCardRedeemSelection } from "@/components/billing/InlineGiftCardRedemption";
import { usePaymentProcessor } from "@/components/billing/core/usePaymentProcessor";
import { PaymentCollector } from "@/components/billing/core/PaymentCollector";
import { supabase } from "@/integrations/supabase/client";
import { useClinicTaxMode } from "@/hooks/useClinicTaxMode";
import { toast } from "sonner";
import { addDays, format } from "date-fns";
import { QuickCreatePackageDialog } from "./QuickCreatePackageDialog";

interface TreatmentPackageOption {
  id: string;
  package_name: string;
  selling_price: number;
  mrp: number;
  total_sessions: number;
  validity_days: number;
  included_procedures: any;
  tax_enabled?: boolean | null;
  tax_mode?: string | null;
  tax_phase?: string | null;
  tax_type?: string | null;
}

interface PatientOption {
  id: string;
  full_name: string;
  phone: string | null;
  clinic_patient_id?: string;
  patient_code?: string | null;
}

export interface SellPackageSuccessResult {
  patientPackageId?: string;
  doctorId?: string;
  therapistId?: string;
}

interface SellPackageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  doctorId: string;
  /** Pre-select a patient (e.g. from DermaSheet) */
  preselectedPatientId?: string;
  /** Pre-select a package */
  preselectedPackageId?: string;
  onSuccess?: (result?: SellPackageSuccessResult) => void;
}

export function SellPackageDialog({
  open,
  onOpenChange,
  clinicId,
  doctorId,
  preselectedPatientId,
  preselectedPackageId,
  onSuccess,
}: SellPackageDialogProps) {
  const { isNoGst } = useClinicTaxMode(clinicId);
  const [packages, setPackages] = useState<TreatmentPackageOption[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientOption | null>(null);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);
  const patientSearchRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const sellLockRef = useRef(false);

  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [sellingPrice, setSellingPrice] = useState(0);
  const [patientSearch, setPatientSearch] = useState("");

  // Attribution
  const [consultingDoctorId, setConsultingDoctorId] = useState<string | null>(doctorId);
  const [therapistId, setTherapistId] = useState<string | null>(null);
  const [soldById, setSoldById] = useState<string | null>(doctorId);
  const [splitCommission, setSplitCommission] = useState(false);
  const [secondarySellerId, setSecondarySellerId] = useState<string | null>(null);
  const [secondaryShare, setSecondaryShare] = useState(50);

  // Redemptions
  const [coupon, setCoupon] = useState<{ id: string; code: string; amount: number } | null>(null);
  const [walletAmount, setWalletAmount] = useState(0);
  const [voucher, setVoucher] = useState<VoucherRedeemSelection>({ voucherId: null, amount: 0 });
  const [giftCard, setGiftCard] = useState<GiftCardRedeemSelection>({ giftCardId: null, amount: 0 });

  const selectedPackage = packages.find((p) => p.id === selectedPackageId);

  // ─── Compute totals ──────────────────────────────────────────
  // A stale MRP below the selling price showed "Subtotal ₹20,000" on a ₹60,000 bill.
  const mrp = Math.max(Number(selectedPackage?.mrp) || 0, Number(sellingPrice) || 0);
  const packageDiscount = Math.max(0, mrp - sellingPrice);
  const couponDiscount = coupon?.amount || 0;
  const taxableBase = Math.max(0, sellingPrice - couponDiscount);

  // GST per procedure resolution
  const [gstPercent, setGstPercent] = useState(0);
  useEffect(() => {
    (async () => {
      if (!selectedPackage) { setGstPercent(0); return; }
      const pkgSlab = Number(String((selectedPackage as any).tax_type || '').replace(/\D/g, '')) || 0;
      if (pkgSlab > 0) { setGstPercent(pkgSlab); return; }
      const procs = Array.isArray(selectedPackage.included_procedures) ? selectedPackage.included_procedures : [];
      const ids = Array.from(new Set(procs.map((p: any) => p.procedure_id).filter(Boolean)));
      if (ids.length === 0) { setGstPercent(0); return; }
      const { data } = await supabase
        .from('clinic_procedures')
        .select('id, gst_percent')
        .in('id', ids);
      // Use weighted avg by selling_price
      let totalTax = 0;
      let totalBase = 0;
      procs.forEach((p: any) => {
        const m = (data || []).find((d: any) => d.id === p.procedure_id);
        const base = Number(p.total || 0);
        const pct = Number(m?.gst_percent || 0);
        totalTax += (base * pct) / 100;
        totalBase += base;
      });
      setGstPercent(totalBase > 0 ? (totalTax / totalBase) * 100 : 0);
    })();
  }, [selectedPackageId, selectedPackage]);

  // Honour the package's tax configuration (Clinic Admin → Packages).
  // No-GST clinics never charge tax on package sales.
  const taxOnSale = !isNoGst && !!selectedPackage
    && selectedPackage.tax_enabled !== false
    && !['on_redeem', 'on_redemption'].includes(selectedPackage.tax_phase || 'on_sell');
  const taxInclusive = (selectedPackage?.tax_mode || 'exclusive') === 'inclusive';
  const effectiveGst = taxOnSale ? gstPercent : 0;
  const taxAmount = effectiveGst <= 0
    ? 0
    : taxInclusive
      ? Number((taxableBase - taxableBase / (1 + effectiveGst / 100)).toFixed(2))
      : Number(((taxableBase * effectiveGst) / 100).toFixed(2));
  const cgst = Number((taxAmount / 2).toFixed(2));
  const sgst = Number((taxAmount - cgst).toFixed(2));
  const grandTotal = Number((taxInclusive ? taxableBase : taxableBase + taxAmount).toFixed(2));

  const redemptionsTotal = walletAmount + voucher.amount + giftCard.amount;
  const payableAfterRedemptions = Math.max(0, grandTotal - redemptionsTotal);

  // ─── Installments ────────────────────────────────────────────
  const [plans, setPlans] = useState<any[]>([]);
  const [payMode, setPayMode] = useState<"full" | "plan" | "custom">("full");
  const [planId, setPlanId] = useState("");
  const [schedule, setSchedule] = useState<{ due_date: string; amount: number }[]>([]);
  const activePlan = plans.find((p) => p.id === planId);
  const eligiblePlans = plans.filter((p) =>
    (!p.package_ids?.length || p.package_ids.includes(selectedPackageId)) &&
    Number(p.min_package_amount || 0) <= sellingPrice);
  // KAN-31: amounts/dates are editable only under Custom EMI; master plans are read-only.
  const scheduleEditable = payMode === "custom";

  const buildSchedule = (down: number, n: number, gap: number) => {
    const total = payableAfterRedemptions;
    const d = Math.min(total, Math.max(0, Number(down.toFixed(2))));
    const rest = total - d;
    const each = n > 0 ? Math.floor((rest / n) * 100) / 100 : 0;
    const rows = [{ due_date: format(new Date(), "yyyy-MM-dd"), amount: d }];
    for (let i = 1; i <= n; i++) {
      const amt = i === n ? Number((rest - each * (n - 1)).toFixed(2)) : each;
      rows.push({ due_date: format(addDays(new Date(), gap * i), "yyyy-MM-dd"), amount: amt });
    }
    return rows;
  };

  useEffect(() => {
    if (payMode === "full") { setSchedule([]); return; }
    if (payMode === "plan") {
      if (!activePlan) { setSchedule([]); return; }
      const down = activePlan.down_payment_type === "percent"
        ? (payableAfterRedemptions * Number(activePlan.down_payment_value)) / 100
        : Number(activePlan.down_payment_value);
      setSchedule(buildSchedule(down, Number(activePlan.num_installments), Number(activePlan.interval_days)));
    } else {
      setSchedule(buildSchedule(payableAfterRedemptions / 2, 1, 30));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payMode, planId, payableAfterRedemptions]);

  // KAN-29: pre-select the master plan so all data is filled in automatically.
  useEffect(() => {
    if (payMode !== "plan") return;
    if (planId && eligiblePlans.some((p) => p.id === planId)) return;
    setPlanId(eligiblePlans[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payMode, selectedPackageId, plans.length, sellingPrice]);

  const scheduleTotal = schedule.reduce((a, r) => a + Number(r.amount || 0), 0);
  const scheduleValid = payMode === "full" || (schedule.length >= 2 && Math.abs(scheduleTotal - payableAfterRedemptions) < 1 && schedule.every((r) => r.amount >= 0 && r.due_date));
  const dueNow = payMode === "full" ? payableAfterRedemptions : Number(schedule[0]?.amount || 0);

  const updateRow = (i: number, patch: Partial<{ due_date: string; amount: number }>) =>
    setSchedule((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  // Payment processor — drives PaymentCollector
  const proc = usePaymentProcessor({ totalAmount: dueNow });

  // Reset proc payment amount when total changes
  useEffect(() => {
    proc.setInitialAmount(dueNow);
    proc.setAllowPartialPayment(payMode !== "full");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueNow, payMode]);

  useEffect(() => {
    if (open) {
      fetchData();
      setSelectedPackageId(preselectedPackageId || "");
      if (preselectedPatientId) {
        setSelectedPatientId(preselectedPatientId);
        supabase
          .from("profiles")
          .select("id, full_name, phone")
          .eq("id", preselectedPatientId)
          .maybeSingle()
          .then(({ data }) => {
            if (data) setSelectedPatient(data as PatientOption);
          });
      } else {
        setSelectedPatientId("");
        setSelectedPatient(null);
      }
      setPatientSearch("");
      setPatientDropdownOpen(false);
      setConsultingDoctorId(doctorId);
      setSoldById(doctorId);
      setTherapistId(null);
      setSplitCommission(false);
      setSecondarySellerId(null);
      setSecondaryShare(50);
      setCoupon(null);
      setWalletAmount(0);
      setVoucher({ voucherId: null, amount: 0 });
      setGiftCard({ giftCardId: null, amount: 0 });
      setPayMode("full");
      setPlanId("");
    }
  }, [open, preselectedPackageId, preselectedPatientId, doctorId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (patientSearchRef.current && !patientSearchRef.current.contains(e.target as Node)) {
        setPatientDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (selectedPatientId && selectedPatient) return;

    let active = true;
    const timer = setTimeout(async () => {
      setSearchingPatients(true);
      try {
        const resolvedClinicId = clinicId || (await doctorClinicId(doctorId));
        const results = await searchMyClinicPatients(patientSearch, resolvedClinicId);
        if (active) {
          setPatients(results as PatientOption[]);
        }
      } catch (err) {
        console.error("Error searching patients:", err);
        if (active) toast.error("Patient search failed. Check your connection and try again.");
      } finally {
        if (active) setSearchingPatients(false);
      }
    }, patientSearch ? 250 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, patientSearch, clinicId, doctorId, selectedPatientId, selectedPatient]);

  useEffect(() => {
    if (selectedPackage) setSellingPrice(selectedPackage.selling_price);
  }, [selectedPackageId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: pkgData } = await supabase
        .from("treatment_packages" as any)
        .select("id, package_name, selling_price, mrp, total_sessions, validity_days, included_procedures, tax_enabled, tax_mode, tax_phase, tax_type")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .order("package_name");
      const activePkgs = (pkgData as unknown as TreatmentPackageOption[]) || [];
      setPackages(activePkgs);
      if (preselectedPackageId && !activePkgs.some(p => p.id === preselectedPackageId)) {
        setSelectedPackageId("");
        toast.error("The selected package is inactive and cannot be sold. Please activate it first.");
      }
      const { data: planData } = await supabase
        .from("package_installment_plans" as any)
        .select("*")
        .or(`clinic_id.eq.${clinicId},is_global.eq.true`)
        .eq("is_active", true)
        .order("name");
      setPlans((planData as any[]) || []);
    } catch (error) {
      console.error("Error fetching sell dialog data:", error);
    } finally {
      setLoading(false);
    }
  };

  const primaryShare = 100 - (splitCommission ? secondaryShare : 0);
  const amountError = (() => {
    try { requirePackageAmounts(sellingPrice, grandTotal, couponDiscount, [walletAmount, voucher.amount, giftCard.amount]); return null; }
    catch (error) { return error instanceof Error ? error.message : 'Invalid package amounts'; }
  })();

  const canConfirm = !!selectedPackageId && !!selectedPatientId && !!soldById
    && !!consultingDoctorId
    && !amountError
    && (!splitCommission || (!!secondarySellerId && secondarySellerId !== soldById && secondaryShare > 0 && secondaryShare < 100))
    && scheduleValid
    && (payableAfterRedemptions <= 0 || proc.canSubmit);

  const handleSell = async () => {
    if (sellLockRef.current) return; // block double-clicks creating two packages
    sellLockRef.current = true;
    try {
      if (!selectedPackageId || !packages.some(p => p.id === selectedPackageId)) {
        toast.error("The selected package is inactive or invalid. Please select an active package.");
        return;
      }

      if (selectedPackageId && selectedPatientId) {
        const { data: existing } = await (supabase
          .from("patient_packages" as any)
          .select("id, created_at")
          .eq("patient_id", selectedPatientId)
          .eq("clinic_id", clinicId)
          .eq("package_id", selectedPackageId)
          .eq("status", "active") as any);
        const list = (existing as any[]) || [];
        if (list.some((r) => Date.now() - new Date(r.created_at).getTime() < 10 * 60 * 1000)) {
          toast.error("This package was just sold to this patient. Check their packages before selling again.");
          return;
        }
        if (list.length && !window.confirm("This patient already has this package active. Sell it again as a second package?")) {
          return;
        }
      }
      await handleSellInner();
    } finally {
      sellLockRef.current = false;
    }
  };

  const handleSellInner = async () => {
    if (!selectedPackageId || !selectedPatientId || !selectedPackage) {
      toast.error("Please select a package and patient");
      return;
    }
    if (!consultingDoctorId) {
      toast.error("Please select doctor");
      return;
    }
    if (!soldById) {
      toast.error("Please select who sold this package");
      return;
    }

    if (amountError) { toast.error(amountError); return; }
    if (splitCommission && (!secondarySellerId || secondarySellerId === soldById || secondaryShare <= 0 || secondaryShare >= 100)) {
      toast.error('Choose a different secondary seller and a share between 1% and 99%');
      return;
    }

    if (!scheduleValid) {
      toast.error(`Installments must add up to ₹${payableAfterRedemptions.toFixed(2)}`);
      return;
    }
    try {
      const validFrom = new Date();
      const validUntil = addDays(validFrom, selectedPackage.validity_days);

      // 1. Create patient_packages
      const { data: patientPkg, error: pkgError } = await (supabase
        .from("patient_packages" as any)
        .insert({
          patient_id: selectedPatientId,
          package_id: selectedPackageId,
          clinic_id: clinicId,
          doctor_id: consultingDoctorId,
          therapist_id: therapistId,
          purchase_date: format(validFrom, "yyyy-MM-dd"),
          purchase_price: sellingPrice,
          total_sessions: selectedPackage.total_sessions,
          sessions_used: 0,
          valid_from: format(validFrom, "yyyy-MM-dd"),
          valid_until: Number(selectedPackage.validity_days) > 0 ? format(validUntil, "yyyy-MM-dd") : null,
          status: "active",
        })
        .select("id")
        .single() as any);
      if (pkgError) throw pkgError;

      // 2. Build invoice items
      const procsArr = Array.isArray(selectedPackage.included_procedures) ? selectedPackage.included_procedures : [];
      const procIds = Array.from(new Set(procsArr.map((p: any) => p.procedure_id).filter(Boolean)));
      const gstByProcId: Record<string, { gst: number; hsn: string | null }> = {};
      if (procIds.length > 0) {
        const { data: procMasters } = await supabase
          .from("clinic_procedures")
          .select("id, gst_percent, hsn_code")
          .in("id", procIds);
        (procMasters || []).forEach((p: any) => {
          gstByProcId[p.id] = { gst: Number(p.gst_percent) || 0, hsn: p.hsn_code || null };
        });
      }

      // Scale lines so a custom selling price flows into the invoice
      const procsSum = procsArr.reduce((a: number, p: any) => a + Number(p.total || 0), 0);
      const priceFactor = procsSum > 0 ? sellingPrice / procsSum : 1;
      const itemPayloads = procsArr.map((proc: any) => {
        const qty = Number(proc.sessions || 1);
        const unit = Number(proc.price_per_session || 0);
        const lineGross = qty * unit;
        const lineTotalPreTax = Number(proc.total || 0) * priceFactor;
        const discount = Math.max(0, lineGross - lineTotalPreTax);
        const pkgSlab = Number(String((selectedPackage as any).tax_type || '').replace(/\D/g, '')) || 0;
        const masterPct = taxOnSale ? (pkgSlab || gstByProcId[proc.procedure_id]?.gst || 0) : 0;
        const taxable = Math.max(0, lineGross - discount);
        // Inclusive: GST is carved out of the line price, never added on top.
        const taxAmt = masterPct <= 0
          ? 0
          : taxInclusive
            ? Number((taxable - taxable / (1 + masterPct / 100)).toFixed(2))
            : Number(((taxable * masterPct) / 100).toFixed(2));
        const cgstAmt = Number((taxAmt / 2).toFixed(2));
        const sgstAmt = Number((taxAmt - cgstAmt).toFixed(2));
        return {
          item_type: "package_procedure",
          item_name: proc.procedure_name,
          quantity: qty,
          unit_price: unit,
          discount_percent: 0,
          discount_amount: discount,
          tax_percent: masterPct,
          tax_amount: taxAmt,
          cgst_amount: cgstAmt,
          sgst_amount: sgstAmt,
          igst_amount: 0,
          total_amount: Number((taxInclusive ? taxable : taxable + taxAmt).toFixed(2)),
          hsn_code: gstByProcId[proc.procedure_id]?.hsn || null,
          ref_id: proc.procedure_id || null,
          ref_type: "clinic_procedures",
        } as any;
      });

      // 3. Create invoice + payments via processor
      const { invoice } = await proc.createInvoiceWithPayment({
        voucherId: voucher.voucherId,
        paymentSplits: withCheckoutBenefits(proc.payments, [
          { method: 'wallet', amount: walletAmount }, { method: 'voucher', amount: voucher.amount },
          { method: 'gift_card', amount: giftCard.amount },
        ], grandTotal),
        clinicId,
        patientId: selectedPatientId,
        doctorId: consultingDoctorId,
        therapistId: therapistId,
        invoiceType: 'package',
        totals: {
          subtotal: mrp,
          totalDiscount: packageDiscount + couponDiscount,
          postTaxDiscount: 0,
          taxAmount,
          cgst, sgst, igst: 0,
          isInterstate: false,
          total: grandTotal,
        } as any,
        discountPercent: mrp > 0 ? ((mrp - sellingPrice) / mrp) * 100 : 0,
        notes: `Package: ${selectedPackage.package_name}${payMode !== "full" ? ` · Installments: ${schedule.length}${activePlan ? ` (${activePlan.name}${Number(activePlan.processing_fee) > 0 ? `, fee ₹${activePlan.processing_fee}` : ""})` : " (custom)"}` : ""}`,
        itemPayloads,
        couponId: coupon?.id || null,
        couponDiscountAmount: couponDiscount,
      });

      // Set sold_by on the invoice (processor doesn't accept the param)
      await supabase.from('invoices').update({ sold_by_user_id: soldById } as any).eq('id', invoice.id);
      // Make sure the buyer is on this clinic's patient list
      const { data: existingRel } = await supabase.from('clinic_patient_relationships')
        .select('id').eq('clinic_id', clinicId).eq('patient_id', selectedPatientId).limit(1).maybeSingle();
      if (!existingRel) {
        await supabase.from('clinic_patient_relationships').insert({
          clinic_id: clinicId, patient_id: selectedPatientId, relationship_status: 'active',
          consent_given: true, consent_date: new Date().toISOString(), notes: 'Linked on package sale',
        } as any);
      }
      // Link the package to its invoice so payment status can be tracked
      if ((patientPkg as any)?.id) {
        await supabase.from('patient_packages').update({ invoice_id: invoice.id } as any).eq('id', (patientPkg as any).id);
      }

      // 3b. Installment schedule
      if (payMode !== "full" && (patientPkg as any)?.id) {
        const paidNow = proc.paidAmount;
        const rows = schedule.map((r, i) => {
          const paid = i === 0 ? Math.min(paidNow, r.amount) : 0;
          return {
            clinic_id: clinicId,
            patient_package_id: (patientPkg as any).id,
            patient_id: selectedPatientId,
            invoice_id: invoice.id,
            plan_id: payMode === "plan" ? planId || null : null,
            installment_no: i + 1,
            due_date: r.due_date,
            amount: r.amount,
            paid_amount: paid,
            status: paid >= r.amount - 0.01 ? "paid" : paid > 0 ? "partial" : "pending",
            paid_at: paid > 0 ? new Date().toISOString() : null,
          };
        });
        const { error: instErr } = await supabase.from("patient_package_installments" as any).insert(rows as any);
        if (instErr) console.error("Installment schedule save failed", instErr);
      }

      // 4. Persist redemptions (wallet handled by processor)
      // Voucher and wallet redemption already committed in the invoice transaction.
      if (giftCard.giftCardId && giftCard.amount > 0) {
        await supabase.from('voucher_redemptions').insert({
          voucher_id: giftCard.giftCardId,
          invoice_id: invoice.id,
          amount_redeemed: giftCard.amount,
        } as any);
      }
      // Coupon usage is recorded atomically by the invoice trigger.

      // 5. Commission split — record against the first invoice line
      const { data: firstLine } = await supabase
        .from('invoice_items')
        .select('id, total_amount')
        .eq('invoice_id', invoice.id)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (firstLine && soldById) {
        const lineAmount = Number((firstLine as any).total_amount || sellingPrice);
        const commissions: any[] = [{
          invoice_line_id: (firstLine as any).id,
          invoice_id: invoice.id,
          clinic_id: clinicId,
          staff_id: soldById,
          share_percent: primaryShare,
          amount: Number((lineAmount * primaryShare / 100).toFixed(2)),
        }];
        if (splitCommission && secondarySellerId) {
          commissions.push({
            invoice_line_id: (firstLine as any).id,
            invoice_id: invoice.id,
            clinic_id: clinicId,
            staff_id: secondarySellerId,
            share_percent: secondaryShare,
            amount: Number((lineAmount * secondaryShare / 100).toFixed(2)),
          });
        }
        await supabase.from('invoice_line_commissions').insert(commissions as any);
      }

      const receipt = {
        title: payMode === "full" ? "Payment Receipt" : "Down Payment Receipt",
        patientName: selectedPatient?.full_name || patients.find((p: any) => p.id === selectedPatientId)?.full_name || "Patient",
        invoiceNumber: (invoice as any).invoice_number,
        packageName: selectedPackage?.package_name,
        amount: Number(proc.paidAmount || 0),
        note: payMode === "full" ? "Package paid" : "Remaining as per schedule",
        schedule: payMode === "full" ? [] : schedule,
      };
      toast.success("Package sold and payment recorded", {
        duration: 3000,
        action: { label: "Print receipt", onClick: () => { if (!printPaymentReceipt(receipt)) toast.error("Allow pop-ups to print the receipt"); } },
      });

      // Send Package Booking Consent & Declaration link via WhatsApp if clinic automation enabled
      if ((patientPkg as any)?.id) {
        supabase.functions.invoke('send-package-consent-whatsapp', {
          body: { patient_package_id: (patientPkg as any).id },
        }).then(({ data }: any) => {
          if (data?.sent) {
            toast.info("Package declaration form sent to patient via WhatsApp");
          }
        }).catch((err: any) => console.warn('Could not dispatch package consent WhatsApp', err));
      }

      onOpenChange(false);
      onSuccess?.({
        patientPackageId: (patientPkg as any)?.id,
        doctorId: consultingDoctorId || undefined,
        therapistId: therapistId || undefined,
      });
    } catch (error: any) {
      console.error("Error selling package:", error);
      const msg = String(error?.message || "");
      // KAN-171: never show raw database wording to front-desk users.
      toast.error(
        error?.code === "22P02" || /invalid input syntax/i.test(msg)
          ? "Some details are missing. Please select doctor, patient and package, then try again."
          : msg || "Failed to sell package",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Sell Package to Patient
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* ─── LEFT: Package + Patient + Attribution ─── */}
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Treatment Package *</Label>
                  <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-primary" onClick={() => setQuickCreateOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> New package
                  </Button>
                </div>
                <Select value={selectedPackageId} onValueChange={setSelectedPackageId}>
                  <SelectTrigger>
                    <SelectValue placeholder={packages.length ? "Select a package..." : "No packages yet — create one"} />
                  </SelectTrigger>
                  <SelectContent>
                    {packages.map((pkg) => (
                      <SelectItem key={pkg.id} value={pkg.id}>
                        <div className="flex items-center justify-between gap-4">
                          <span>{pkg.package_name}</span>
                          <span className="text-xs text-muted-foreground">₹{pkg.selling_price.toLocaleString()}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <QuickCreatePackageDialog
                  open={quickCreateOpen}
                  onOpenChange={setQuickCreateOpen}
                  clinicId={clinicId}
                  onCreated={async (id) => {
                    await fetchData();
                    setSelectedPackageId(id);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label>Patient *</Label>
                {selectedPatientId && selectedPatient ? (
                  <div className="flex items-center justify-between p-2.5 rounded-md border border-input bg-muted/30">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-xs shrink-0">
                        {(selectedPatient.full_name || 'P').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate leading-none">{selectedPatient.full_name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {selectedPatient.phone && (
                            <span className="text-xs text-muted-foreground">{selectedPatient.phone}</span>
                          )}
                          {selectedPatient.clinic_patient_id && (
                            <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">
                              #{selectedPatient.clinic_patient_id}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    {(
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs h-7 px-2 shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setSelectedPatientId("");
                          setSelectedPatient(null);
                          setPatientSearch("");
                          setPatientDropdownOpen(true);
                        }}
                      >
                        Change
                      </Button>
                    )}
                  </div>
                ) : selectedPatientId && !selectedPatient ? (
                  <div className="flex items-center justify-between p-2.5 rounded-md border bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Loading patient details...</span>
                    </div>
                  </div>
                ) : (
                  <div className="relative space-y-1" ref={patientSearchRef}>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search patient by name, phone, or ID..."
                        value={patientSearch}
                        onChange={(e) => {
                          setPatientSearch(e.target.value);
                          setPatientDropdownOpen(true);
                        }}
                        onFocus={() => setPatientDropdownOpen(true)}
                        className="pl-8 h-9 text-sm"
                        autoFocus
                      />
                      {searchingPatients && (
                        <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground animate-spin" />
                      )}
                    </div>

                    {patientDropdownOpen && (
                      <div className="absolute z-50 left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto rounded-md border bg-popover p-1 shadow-md text-popover-foreground">
                        {patients.length > 0 ? (
                          patients.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className="w-full text-left px-2.5 py-1.5 rounded-sm hover:bg-accent hover:text-accent-foreground text-sm flex items-center justify-between cursor-pointer transition-colors"
                              onClick={() => {
                                setSelectedPatient(p);
                                setSelectedPatientId(p.id);
                                setPatientSearch("");
                                setPatientDropdownOpen(false);
                              }}
                            >
                              <div className="min-w-0 pr-2">
                                <span className="font-medium text-foreground">{p.full_name}</span>
                                {p.clinic_patient_id && (
                                  <span className="ml-1.5 text-xs text-muted-foreground font-mono">
                                    #{p.clinic_patient_id}
                                  </span>
                                )}
                              </div>
                              {p.phone && (
                                <span className="text-xs text-muted-foreground shrink-0">{p.phone}</span>
                              )}
                            </button>
                          ))
                        ) : (
                          <div className="py-3 text-center text-xs text-muted-foreground">
                            {searchingPatients ? (
                              <span className="flex items-center justify-center gap-1.5">
                                <Loader2 className="h-3 w-3 animate-spin" /> Searching...
                              </span>
                            ) : patientSearch.trim() ? (
                              `No matching patients found for "${patientSearch}"`
                            ) : (
                              "No patients found"
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Attribution */}
              <div className="rounded-md border p-3 space-y-3 bg-muted/20">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5" /> Attribution
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Consulting Doctor *</Label>
                  <StaffPicker
                    clinicId={clinicId}
                    value={consultingDoctorId}
                    onChange={setConsultingDoctorId}
                    filter="doctor"
                    placeholder="Select doctor"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Therapist (optional)</Label>
                  <StaffPicker
                    clinicId={clinicId}
                    value={therapistId}
                    onChange={setTherapistId}
                    filter="therapist"
                    placeholder="Select therapist"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Sold By *</Label>
                  <StaffPicker
                    clinicId={clinicId}
                    value={soldById}
                    onChange={setSoldById}
                    filter="all"
                    placeholder="Who sold this?"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Label htmlFor="split-comm" className="text-xs cursor-pointer flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> Split commission
                  </Label>
                  <Switch id="split-comm" checked={splitCommission} onCheckedChange={setSplitCommission} />
                </div>

                {splitCommission && (
                  <div className="space-y-2 pl-2 border-l-2 border-primary/30">
                    <Label className="text-xs">Secondary Seller</Label>
                    <StaffPicker
                      clinicId={clinicId}
                      value={secondarySellerId}
                      onChange={setSecondarySellerId}
                      filter="all"
                      placeholder="Select co-seller"
                      excludeIds={soldById ? [soldById] : []}
                    />
                    <div className="flex items-center gap-2">
                      <Label className="text-xs whitespace-nowrap">Secondary share %</Label>
                      <Input
                        type="number" min={1} max={99}
                        value={secondaryShare}
                        onChange={(e) => setSecondaryShare(Math.max(1, Math.min(99, Number(e.target.value) || 0)))}
                        className="h-7 w-20 text-xs"
                      />
                      <span className="text-[10px] text-muted-foreground">Primary gets {primaryShare}%</span>
                    </div>
                  </div>
                )}
              </div>

              {selectedPatientId && (
                <AiSalesInsightsPanel
                  patientId={selectedPatientId}
                  clinicId={clinicId}
                  onSelectPackage={(pkgId) => setSelectedPackageId(pkgId)}
                  compact
                />
              )}
            </div>

            {/* ─── RIGHT: Pricing + Redemptions + Payment ─── */}
            <div className="space-y-4">
              {selectedPackage && (
                <div className="rounded-lg border bg-muted/30 p-3 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">MRP</span><span>₹{mrp.toLocaleString()}</span></div>
                  <div className="space-y-1">
                    <Label className="text-xs">Selling Price (₹)</Label>
                    <Input
                      type="number" min={0}
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(parseFloat(e.target.value) || 0)}
                      className="h-8"
                    />
                  </div>
                  {packageDiscount > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Package Discount</span>
                      <Badge variant="secondary" className="text-scoring-excellent">−₹{packageDiscount.toFixed(2)}</Badge>
                    </div>
                  )}
                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Coupon</span>
                      <span className="text-scoring-excellent">−₹{couponDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">Tax mode</span><span>{!taxOnSale ? (selectedPackage?.tax_enabled === false ? "No tax" : "Tax on redemption") : taxInclusive ? "Tax inclusive" : "Tax exclusive"}</span></div>
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">Taxable</span><span>₹{(taxInclusive ? taxableBase - taxAmount : taxableBase).toFixed(2)}</span></div>
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">GST ({effectiveGst.toFixed(1)}%{taxInclusive && taxAmount > 0 ? ", included" : ""})</span><span>₹{taxAmount.toFixed(2)}</span></div>
                  <div className="flex justify-between text-base font-semibold pt-2 border-t">
                    <span>Grand Total</span><span>₹{grandTotal.toFixed(2)}</span>
                  </div>
                  {amountError && <p role="alert" className="text-xs text-destructive">{amountError}</p>}
                  {redemptionsTotal > 0 && (
                    <>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Redemptions</span><span>−₹{redemptionsTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold">
                        <span>Payable Now</span><span>₹{payableAfterRedemptions.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {selectedPatientId && selectedPackage && (
                <>
                  <CouponApplyBlock
                    clinicId={clinicId}
                    subtotal={sellingPrice}
                    appliedCode={coupon?.code}
                    appliedAmount={coupon?.amount}
                    onApply={(id, code, amt) => setCoupon({ id, code, amount: amt })}
                    onClear={() => setCoupon(null)}
                  />
                  <InlineWalletRedemption
                    patientId={selectedPatientId}
                    clinicId={clinicId}
                    invoiceTotal={grandTotal - voucher.amount - giftCard.amount}
                    amount={walletAmount}
                    onChange={setWalletAmount}
                  />
                  <InlineVoucherRedemption
                    patientId={selectedPatientId}
                    clinicId={clinicId}
                    maxAmount={Math.max(0, grandTotal - walletAmount - giftCard.amount)}
                    value={voucher}
                    onChange={setVoucher}
                  />
                  <InlineGiftCardRedemption
                    patientId={selectedPatientId}
                    clinicId={clinicId}
                    maxAmount={Math.max(0, grandTotal - walletAmount - voucher.amount)}
                    value={giftCard}
                    onChange={setGiftCard}
                  />
                </>
              )}

              {selectedPatientId && selectedPackage && payableAfterRedemptions > 0 && (
                <div className="rounded-lg border p-3 space-y-3">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" /> Payment type
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(["full", "plan", "custom"] as const).map((m) => (
                      <Button key={m} type="button" size="sm" variant={payMode === m ? "default" : "outline"} onClick={() => setPayMode(m)}>
                        {m === "full" ? "Full payment" : m === "plan" ? "Installment plan" : "Custom EMI"}
                      </Button>
                    ))}
                  </div>
                  {payMode === "plan" && (
                    eligiblePlans.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No installment plans for this package. Ask the clinic admin to add one under Billing → Installment Plans, or use Custom EMI.</p>
                    ) : (
                      <Select value={planId} onValueChange={setPlanId}>
                        <SelectTrigger className="h-9"><SelectValue placeholder="Choose installment plan" /></SelectTrigger>
                        <SelectContent>
                          {eligiblePlans.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} · {p.down_payment_type === "percent" ? `${p.down_payment_value}%` : `₹${p.down_payment_value}`} down + {p.num_installments} × every {p.interval_days}d
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )
                  )}
                  {payMode !== "full" && schedule.length > 0 && (
                    <div className="space-y-2">
                      {payMode === "plan" && activePlan && !scheduleEditable && (
                        <p className="text-xs text-muted-foreground">Amounts and dates come from the installment plan set by the clinic admin and can't be changed here.</p>
                      )}
                      {schedule.map((r, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className="text-xs w-16 shrink-0 text-muted-foreground">{i === 0 ? "Pay now" : `EMI ${i}`}</span>
                          <Input type="date" className="h-8 text-xs" value={r.due_date} disabled={i === 0 || !scheduleEditable}
                            onChange={(e) => updateRow(i, { due_date: e.target.value })} />
                          <Input type="number" min={0} className="h-8 text-xs w-28" value={r.amount} disabled={!scheduleEditable}
                            onChange={(e) => updateRow(i, { amount: parseFloat(e.target.value) || 0 })} />
                          {scheduleEditable && i > 0 && schedule.length > 2 && (
                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8"
                              onClick={() => setSchedule((rows) => rows.filter((_, idx) => idx !== i))}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ))}
                      {scheduleEditable && (
                        <Button type="button" size="sm" variant="outline" onClick={() => {
                          const last = schedule[schedule.length - 1];
                          setSchedule((rows) => [...rows, { due_date: format(addDays(new Date(last.due_date), 30), "yyyy-MM-dd"), amount: 0 }]);
                        }}>
                          <Plus className="h-3.5 w-3.5 mr-1" /> Add installment
                        </Button>
                      )}
                      <div className={`flex justify-between text-xs ${scheduleValid ? "text-muted-foreground" : "text-destructive"}`}>
                        <span>Schedule total</span>
                        <span>₹{scheduleTotal.toFixed(2)} / ₹{payableAfterRedemptions.toFixed(2)}</span>
                      </div>
                      {activePlan && Number(activePlan.processing_fee) > 0 && (
                        <p className="text-xs text-muted-foreground">Processing fee ₹{activePlan.processing_fee} (collect separately)</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {selectedPatientId && selectedPackage && payableAfterRedemptions > 0 && (
                <div className="border-t pt-3">
                  <PaymentCollector
                    payments={proc.payments}
                    amountDueNow={dueNow}
                    paidAmount={proc.paidAmount}
                    remaining={proc.remaining}
                    processing={proc.processing}
                    allowPartialPayment={proc.allowPartialPayment}
                    canSubmit={proc.canSubmit && scheduleValid}
                    promoCodeInput={proc.promoCodeInput}
                    promoCodeApplied={proc.promoCodeApplied}
                    validatingPromo={proc.validatingPromo}
                    onAddMethod={proc.addPaymentMethod}
                    onUpdateAmount={proc.updatePaymentAmount}
                    onRemoveMethod={proc.removePaymentMethod}
                    onAllowPartialChange={proc.setAllowPartialPayment}
                    onPromoCodeChange={proc.setPromoCodeInput}
                    onValidatePromo={() => proc.validatePromoCode(sellingPrice)}
                    onClearPromo={proc.clearPromoCode}
                    onSubmit={handleSell}
                    patientId={selectedPatientId}
                    clinicId={clinicId}
                    hideDiscount
                    submitLabel={`Sell Package & Collect ₹${proc.paidAmount.toFixed(2)}`}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {payableAfterRedemptions <= 0 && (
            <Button onClick={handleSell} disabled={!canConfirm || proc.processing}>
              {proc.processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Sale (Fully Redeemed)
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
