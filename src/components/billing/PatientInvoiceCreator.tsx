import { SoldByAllSelect } from './core/SoldByAllSelect';
import { withCheckoutBenefits } from '@/lib/billing/checkoutBenefits';
import React, { useState } from 'react';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { Loader2, X, Settings2, ChevronDown, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import {
  useInvoiceBuilder,
  useCatalogSearch,
  usePaymentProcessor,
  InvoiceTotalsPanel,
  BillingItemType,
} from './core';
import { CompactLineItem } from './core/CompactLineItem';
import { UnifiedItemPicker } from './core/UnifiedItemPicker';
import { useSoldByStaff } from './core/useSoldByStaff';
import { activateSoldPackages } from './core/activateSoldPackages';
import { StaffPicker } from '@/components/staff/StaffPicker';
import { requirePackageDoctor } from '@/lib/billing/packageSaleValidation';
import { loadPackageVisitCoverage, requireUncoveredVisitItems } from '@/lib/billing/packageVisitBilling';
import { CouponApplyBlock } from './CouponApplyBlock';
import { InvoiceSeriesSelect } from './InvoiceSeriesSelect';
import { CheckoutOptionsBlock } from './CheckoutOptionsBlock';
import { PreviousDuesChip } from './PreviousDuesChip';
import { InlineWalletRedemption } from './InlineWalletRedemption';
import { InlineVoucherRedemption, VoucherRedeemSelection } from './InlineVoucherRedemption';
import { InlineGiftCardRedemption, GiftCardRedeemSelection, redeemGiftCard } from './InlineGiftCardRedemption';
import { InlineMembershipBenefit, MembershipBenefitState } from './InlineMembershipBenefit';
import { recordMembershipUsage } from './core/membershipRules';
import { useInvoiceTemplateDefaults } from '@/hooks/useInvoiceTemplateDefaults';
import { supabase } from '@/integrations/supabase/client';
import { bookedServiceEntries } from '@/lib/bookedServiceEntries';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';

interface PatientInvoiceCreatorProps {
  patientId: string;
  patientName: string;
  clinicId: string;
  branchId?: string;
  caseSheetId?: string;
  doctorId?: string;
  appointmentId?: string;
  onInvoiceCreated: (invoiceId: string) => void;
  onCancel: () => void;
  initialItemType?: 'medicine' | 'lab_test';
  skipVisitPrefill?: boolean;
}

export const PatientInvoiceCreator: React.FC<PatientInvoiceCreatorProps> = ({
  patientId,
  patientName,
  clinicId,
  branchId,
  caseSheetId,
  doctorId,
  appointmentId,
  onInvoiceCreated,
  onCancel,
  initialItemType,
  skipVisitPrefill = false,
}) => {
  const { user } = useAuth();
  const permissions = useClinicActionPermissions(clinicId);
  const { data: defaults } = useInvoiceTemplateDefaults(clinicId, branchId);
  const [notes, setNotes] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(doctorId || null);
  React.useEffect(() => { setSelectedDoctorId(doctorId || null); }, [doctorId, clinicId, patientId]);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [invoiceDate, setInvoiceDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [isInterstate, setIsInterstate] = useState(false);
  const [customerStateCode, setCustomerStateCode] = useState('');
  const [invoiceSeriesId, setInvoiceSeriesId] = useState<string | null>(null);

  // Apply clinic-wide template defaults once loaded
  React.useEffect(() => {
    if (!defaults) return;
    if (!invoiceSeriesId && defaults.default_invoice_series_id) {
      setInvoiceSeriesId(defaults.default_invoice_series_id);
    }
    if (!customerStateCode && defaults.default_customer_state_code) {
      setCustomerStateCode(defaults.default_customer_state_code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaults]);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendSms, setSendSms] = useState(true);
  const [checkoutNote, setCheckoutNote] = useState('');
  const [walletRedeemAmount, setWalletRedeemAmount] = useState(0);
  const [voucherRedeem, setVoucherRedeem] = useState<VoucherRedeemSelection>({ voucherId: null, amount: 0 });
  const [giftCardRedeem, setGiftCardRedeem] = useState<GiftCardRedeemSelection>({ giftCardId: null, amount: 0 });
  const [membershipState, setMembershipState] = useState<MembershipBenefitState>({
    membership: null, applied: false, membershipDiscount: 0, pointsRedeemed: 0, pointsEarned: 0,
  });

  const catalog = useCatalogSearch({ clinicId, branchId });
  const soldByStaff = useSoldByStaff(clinicId);
  const [soldPackages, setSoldPackages] = useState<any[]>([]);
  const builder = useInvoiceBuilder({
    pricingTiers: catalog.pricingTiers,
    serviceAreas: catalog.serviceAreas,
    branchOverrides: catalog.branchOverrides,
    productBranchOverrides: catalog.productBranchOverrides,
    procedures: catalog.procedures,
    isInterstate,
  });
  const processor = usePaymentProcessor({ totalAmount: 0 });
  const prefilledFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (skipVisitPrefill || !appointmentId || !clinicId || catalog.loading || prefilledFor.current === appointmentId) return;
    let active = true;
    (async () => {
      try {
      const coverage = await loadPackageVisitCoverage(clinicId, patientId, appointmentId);
      const { data: appointment, error } = await supabase.from('appointments')
        .select('procedure_id, appointment_type, payment_status')
        .eq('id', appointmentId).eq('clinic_id', clinicId).eq('patient_id', patientId).maybeSingle();
      if (error) { toast.error('Could not load booked services'); return; }
      if (!appointment) return;
      const { data: services, error: serviceError } = await supabase.from('appointment_services')
        .select('procedure_id, service_name, price').eq('appointment_id', appointmentId);
      if (serviceError) { toast.error('Could not load booked services'); return; }
      if (!active) return;
      prefilledFor.current = appointmentId;
      for (const entry of bookedServiceEntries({ id: appointment.procedure_id || undefined }, services || [], appointment.appointment_type)) {
        if (coverage.covered && (!entry.id || coverage.procedureIds.includes(entry.id))) continue;
        const procedure = entry.id ? catalog.findProcedure(entry.id) : catalog.procedures.find(p => p.procedure_name === entry.name);
        if (!procedure) continue;
        const type = appointment.appointment_type === 'consultation' ? 'consultation' : 'procedure';
        const uid = builder.addItem(type);
        builder.selectProcedureItem(uid, procedure, type);
        if (entry.agreedPrice !== undefined) {
          builder.updateItemField(uid, 'unit_price', entry.agreedPrice);
          builder.updateItemField(uid, 'discount_percent', 0);
        }
      }
      } catch { toast.error('Could not verify booked package coverage. Check the visit before billing.'); }
    })();
    return () => { active = false; };
  }, [appointmentId, clinicId, patientId, catalog.loading]);

  // Unified item picker → add to builder
  const handleUnifiedItemSelected = (refId: string, type: BillingItemType) => {
    const uid = builder.addItem(type);
    if (['consultation', 'procedure'].includes(type)) {
      const proc = catalog.findProcedure(refId);
      if (proc) {
        builder.selectProcedureItem(uid, proc, type);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Procedure');
      }
    } else if (type === 'lab_test') {
      const labTest = catalog.findLabTest(refId);
      if (labTest) {
        builder.selectLabTestItem(uid, labTest);
      } else {
        const proc = catalog.findProcedure(refId);
        if (proc) {
          builder.selectProcedureItem(uid, proc, 'lab_test');
        } else {
          builder.updateItemField(uid, 'ref_id', refId);
          builder.updateItemField(uid, 'item_name', 'Lab Test');
        }
      }
    } else if (type === 'service') {
      const svc = catalog.findService(refId);
      if (svc) {
        builder.selectServiceItem(uid, svc);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Service');
      }
    } else if (type === 'voucher') {
      const tpl = catalog.findVoucherTemplate(refId);
      if (tpl) {
        builder.selectVoucherTemplateItem(uid, tpl);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Voucher');
      }
    } else {
      const prod = catalog.findProduct(refId);
      if (prod) {
        builder.selectProductItem(uid, prod);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Product');
      }
    }
  };

  const deriveInvoiceType = () => {
    const typeCounts: Record<string, number> = {};
    builder.items.filter(i => i.ref_id || i.item_name?.trim()).forEach(i => {
      const category =
        i.item_type === 'consultation' ? 'consultation' :
        i.item_type === 'procedure' || i.item_type === 'service' ? 'procedure' :
        i.item_type === 'lab_test' ? 'lab' :
        ['product', 'medicine', 'consumable'].includes(i.item_type) ? 'pharmacy' :
        'consultation';
      typeCounts[category] = (typeCounts[category] || 0) + 1;
    });
    const types = Object.keys(typeCounts);
    if (types.length > 1) return 'mixed';
    return types[0] || 'consultation';
  };

  const createInvoice = async () => {
    if (!permissions.canCreateInvoice) { toast.error('You do not have permission to create invoices'); return; }
    if (builder.items.length === 0) { toast.error('Add at least one item'); return; }
    if (builder.hasUnselectedItems) { toast.error('Select an item for every line'); return; }
    if (builder.hasStockIssue) { toast.error('Resolve stock issues first'); return; }
    try { requirePackageDoctor(soldPackages.length, selectedDoctorId); }
    catch (error) { toast.error((error as Error).message); return; }

    // Sync wallet + voucher redemptions into processor before creating invoice
    if (walletRedeemAmount > 0) {
      processor.addPaymentMethod('wallet');
      processor.updatePaymentAmount('wallet', walletRedeemAmount);
      processor.setAllowPartialPayment(true);
    }
    if (voucherRedeem.voucherId && voucherRedeem.amount > 0) {
      processor.addPaymentMethod('voucher');
      processor.updatePaymentAmount('voucher', voucherRedeem.amount);
      processor.setAllowPartialPayment(true);
    }
    if (giftCardRedeem.giftCardId && giftCardRedeem.amount > 0) {
      processor.addPaymentMethod('gift_card' as any);
      processor.updatePaymentAmount('gift_card' as any, giftCardRedeem.amount);
      processor.setAllowPartialPayment(true);
    }
    // Points redemption as a payment method
    const pointsRupeeValue = membershipState.membership && membershipState.pointsRedeemed > 0
      ? membershipState.pointsRedeemed * (membershipState.membership.program.point_value || 1)
      : 0;
    if (pointsRupeeValue > 0) {
      processor.addPaymentMethod('points' as any);
      processor.updatePaymentAmount('points' as any, pointsRupeeValue);
      processor.setAllowPartialPayment(true);
    }

    if (!clinicId) { toast.error('No clinic found for this patient. Link the patient to your clinic first.'); return; }
    try {
      const coverage = await loadPackageVisitCoverage(clinicId, patientId, appointmentId);
      requireUncoveredVisitItems(coverage, builder.items);
      const itemPayloads = builder.buildInvoiceItemPayloads('temp');
      const result = await processor.createInvoiceWithPayment({
        paymentSplits: withCheckoutBenefits(processor.payments, [
          { method: 'wallet', amount: walletRedeemAmount },
          { method: 'voucher', amount: voucherRedeem.amount },
          { method: 'gift_card', amount: giftCardRedeem.amount },
          { method: 'points', amount: pointsRupeeValue },
        ], builder.totals.total),
        voucherId: voucherRedeem.voucherId,
        clinicId,
        patientId,
        doctorId: selectedDoctorId || null,
        branchId: branchId || null,
        tokenId: appointmentId || null,
        invoiceType: deriveInvoiceType(),
        totals: builder.totals,
        discountPercent: builder.invoiceDiscountPercent,
        notes: notes || undefined,
        createdBy: user?.id,
        caseSheetId: caseSheetId || null,
        itemPayloads,
        customerStateCode: isInterstate ? (customerStateCode || null) : null,
        couponId: builder.appliedCouponId,
        couponDiscountAmount: builder.couponDiscountAmount,
        invoiceSeriesId,
        sendEmail,
        sendSms,
        ...(invoiceDate !== format(new Date(), 'yyyy-MM-dd') ? { invoiceDate } : {}),
      });

      // Coupon usage is recorded atomically by the invoice trigger.

      // Voucher redemption is committed atomically with the invoice.


      if (giftCardRedeem.giftCardId && giftCardRedeem.amount > 0) {
        try { await redeemGiftCard(giftCardRedeem.giftCardId, giftCardRedeem.amount); }
        catch (e) { console.error('Gift card redemption failed:', e); }
      }

      // Record membership usage (ledger + balance + invoice tags)
      if (membershipState.membership && (membershipState.applied || membershipState.pointsRedeemed > 0)) {
        try {
          await recordMembershipUsage({
            clinic_id: clinicId,
            patient_id: patientId,
            membership: membershipState.membership,
            invoice_id: result.invoice.id,
            membership_discount: membershipState.membershipDiscount || 0,
            points_earned: membershipState.pointsEarned || 0,
            points_redeemed: membershipState.pointsRedeemed || 0,
          });
        } catch (e) {
          console.error('Membership usage logging failed:', e);
        }
      }

      // Link invoice payment state directly to appointment
      if (appointmentId && result?.invoice) {
        try {
          const isPaid = result.status === 'paid';
          const isPartial = result.status === 'partially_paid';
          await supabase.from('appointments').update({
            payment_status: isPaid ? 'paid' : isPartial ? 'partially_paid' : 'pending',
          }).eq('id', appointmentId).eq('clinic_id', clinicId);
        } catch (linkErr) {
          console.error('Failed to link appointment payment status:', linkErr);
        }
      }

      if (soldPackages.length) {
        try {
          await activateSoldPackages({ packages: soldPackages, patientId, clinicId, doctorId: selectedDoctorId, invoiceId: result.invoice.id });
          toast.success('Package sessions added to the patient');
        } catch (e) {
          toast.error(`Invoice saved, but package sessions could not be added: ${(e as Error).message}`);
          onInvoiceCreated(result.invoice.id);
          return;
        }
        setSoldPackages([]);
      }
      if ((result as any)?.dualResult?.mode === 'split') {
        const clinNum = result?.invoice?.invoice_number || 'INV';
        const pharmNum = (result as any)?.dualResult?.pharmacy_invoice?.invoice_number || 'PHARM';
        toast.success(`Dual GSTIN invoices generated: Clinical (${clinNum}) & Pharmacy (${pharmNum})`);
      } else {
        toast.success('Invoice created');
      }
      onInvoiceCreated(result.invoice.id);
    } catch (err) {
      console.error('Error creating invoice:', err);
      const msg = (err as any)?.message || (err as any)?.details || '';
      toast.error(msg ? `Failed to create invoice: ${msg}` : 'Failed to create invoice');
    }
  };

  if (catalog.loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Loading catalog…</span>
        </CardContent>
      </Card>
    );
  }

  const selectedItems = builder.items.filter(i => i.ref_id || i.item_name?.trim());
  const hasItems = selectedItems.length > 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold">New Invoice for {patientName}</CardTitle>
          <Button aria-label="Close" variant="ghost" size="icon" onClick={onCancel}><X className="h-4 w-4" /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Previous Dues banner */}
        <PreviousDuesChip patientId={patientId} className="w-full justify-start" />

        {/* Compact Line Items */}
        {hasItems && (
          <div className="space-y-0">
            <SoldByAllSelect items={selectedItems} staffOptions={soldByStaff} onFieldChange={builder.updateItemField} />
            {selectedItems.map(item => (
              <CompactLineItem
                key={item.uid}
                item={item}
                onRemove={builder.removeItem}
                onFieldChange={builder.updateItemField}
                staffOptions={soldByStaff}
              />
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <UnifiedItemPicker getItemOptions={catalog.getItemOptions} onItemSelected={handleUnifiedItemSelected} allowedTypes={['medicine']} triggerLabel="Add medicine" />
          <UnifiedItemPicker getItemOptions={catalog.getItemOptions} onItemSelected={handleUnifiedItemSelected} allowedTypes={['lab_test']} triggerLabel="Add lab test" />
        </div>
        {/* Unified Item Picker */}
        <UnifiedItemPicker
          allowedTypes={initialItemType ? [initialItemType] : undefined}
          getItemOptions={catalog.getItemOptions}
          onItemSelected={handleUnifiedItemSelected}
          onPackageSelected={(packageId) => {
            const pkg: any = (catalog as any).findPackage?.(packageId);
            if (!pkg) return;
            const uid = builder.addItem('service');
            builder.updateItemField(uid, 'item_name', pkg.package_name);
            builder.updateItemField(uid, 'unit_price', pkg.selling_price || 0);
            builder.updateItemField(uid, 'ref_id', pkg.id);
            builder.updateItemField(uid, 'quantity', 1);
            builder.updateItemField(uid, 'package_name', pkg.package_name);
            setSoldPackages(prev => [...prev, pkg]);
          }}
          packages={((catalog as any).packages || []).map((p: any) => ({
            id: p.id,
            package_name: p.package_name,
            selling_price: p.selling_price || 0,
            total_sessions: p.total_sessions || 0,
          }))}
        />

        {/* Totals */}
        {soldPackages.length > 0 && (
          <div className="space-y-1.5">
            <Label className="text-xs">Consulting Doctor *</Label>
            <StaffPicker clinicId={clinicId} value={selectedDoctorId} onChange={setSelectedDoctorId} filter="doctor" placeholder="Select consulting doctor" />
          </div>
        )}
        {hasItems && (
          <>
            <Separator />
            <InvoiceTotalsPanel totals={builder.totals} compact />
          </>
        )}

        {/* Coupon */}
        {hasItems && (
          <CouponApplyBlock
            clinicId={clinicId}
            subtotal={builder.totals.subtotal}
            appliedCode={builder.appliedCouponCode}
            appliedAmount={builder.couponDiscountAmount}
            onApply={(id, code, amt) => builder.applyCoupon(id, code, amt)}
            onClear={() => builder.clearCoupon()}
          />
        )}

        {/* Wallet redemption */}
        {hasItems && (
          <InlineWalletRedemption
            patientId={patientId}
            clinicId={clinicId}
            invoiceTotal={builder.totals.total}
            amount={walletRedeemAmount}
            onChange={setWalletRedeemAmount}
          />
        )}

        {/* Voucher redemption */}
        {hasItems && (
          <InlineVoucherRedemption
            patientId={patientId}
            clinicId={clinicId}
            maxAmount={Math.max(0, builder.totals.total - walletRedeemAmount)}
            value={voucherRedeem}
            onChange={setVoucherRedeem}
          />
        )}

        {/* Gift card redemption */}
        {hasItems && (
          <InlineGiftCardRedemption
            patientId={patientId}
            clinicId={clinicId}
            maxAmount={Math.max(0, builder.totals.total - walletRedeemAmount - voucherRedeem.amount)}
            value={giftCardRedeem}
            onChange={setGiftCardRedeem}
          />
        )}

        {/* Membership benefit */}
        {hasItems && (
          <InlineMembershipBenefit
            patientId={patientId}
            clinicId={clinicId}
            items={builder.items}
            setItems={builder.setItemsBulk}
            invoiceTotalAfter={Math.max(0, builder.totals.total - walletRedeemAmount - voucherRedeem.amount - giftCardRedeem.amount)}
            value={membershipState}
            onChange={setMembershipState}
          />
        )}

        {/* Advanced Options — Collapsible */}
        {hasItems && (
          <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between text-xs text-muted-foreground h-8">
                <span className="flex items-center gap-1.5">
                  <Settings2 className="h-3.5 w-3.5" />
                  More options
                </span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">Discount (Pre-Tax)</Label>
                  <div className="flex items-center border border-border rounded-md overflow-hidden h-6">
                    <button
                      type="button"
                      className={`px-2 text-[10px] font-medium h-full transition-colors ${builder.invoiceDiscountType === 'percent' ? 'bg-primary text-primary-foreground' : 'bg-muted/50 text-muted-foreground'}`}
                      onClick={() => { builder.setInvoiceDiscountType('percent'); builder.setInvoiceDiscountValue(0); }}
                    >%</button>
                    <button
                      type="button"
                      className={`px-2 text-[10px] font-medium h-full transition-colors ${builder.invoiceDiscountType === 'amount' ? 'bg-primary text-primary-foreground' : 'bg-muted/50 text-muted-foreground'}`}
                      onClick={() => { builder.setInvoiceDiscountType('amount'); builder.setInvoiceDiscountValue(0); }}
                    >₹</button>
                  </div>
                </div>
                <Input
                  type="number" min={0}
                  max={builder.invoiceDiscountType === 'percent' ? 100 : undefined}
                  value={builder.invoiceDiscountValue}
                  onChange={(e) => builder.setInvoiceDiscountValue(Number(e.target.value))}
                  placeholder={builder.invoiceDiscountType === 'percent' ? '0 %' : '₹ 0'}
                  className="h-8 text-xs"
                />
              </div>

              {/* Final Amount (reverse-calculates GST) */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Final Amount — auto reverse-calculates GST</Label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-muted-foreground">Post-Tax Disc ₹</span>
                    <Input
                      type="number" min={0}
                      value={builder.postTaxDiscountValue || ''}
                      disabled={builder.finalAmountOverride !== null}
                      onChange={(e) => {
                        builder.setFinalAmountOverride(null);
                        builder.setPostTaxDiscountValue(Number(e.target.value));
                      }}
                      placeholder="₹ 0"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground">Final Amount ₹</span>
                    <Input
                      type="number" min={0}
                      value={builder.finalAmountOverride ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === '') {
                          builder.setFinalAmountOverride(null);
                          builder.setPostTaxDiscountValue(0);
                        } else {
                          builder.setFinalAmountOverride(Number(v));
                        }
                      }}
                      placeholder={`₹ ${builder.totals.grandTotalBeforePostDisc.toFixed(0)}`}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
                {builder.totals.reverseDiscount > 0 && (
                  <p className="text-[10px] text-scoring-good">
                    ✓ GST reverse-calculated: discount ₹{builder.totals.reverseDiscount.toFixed(2)} applied pre-tax, GST recalculated on ₹{builder.totals.taxableAmount.toFixed(2)}
                  </p>
                )}
                {builder.totals.postTaxDiscount > 0 && (
                  <p className="text-[10px] text-muted-foreground">
                    Post-tax discount: ₹{builder.totals.postTaxDiscount.toFixed(2)} applied on ₹{builder.totals.grandTotalBeforePostDisc.toFixed(2)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3 w-3" />
                  Invoice Date {invoiceDate !== format(new Date(), 'yyyy-MM-dd') && (
                    <span className="text-[10px] text-scoring-average">(back-dated)</span>
                  )}
                </Label>
                <Input
                  type="date"
                  value={invoiceDate}
                  max={format(new Date(), 'yyyy-MM-dd')}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              {/* Invoice Series prefix */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Invoice Number Prefix</Label>
                <InvoiceSeriesSelect
                  clinicId={clinicId}
                  value={invoiceSeriesId}
                  onChange={setInvoiceSeriesId}
                />
              </div>

              {/* Send invoice on Email / SMS */}
              <CheckoutOptionsBlock
                sendEmail={sendEmail}
                sendSms={sendSms}
                note={checkoutNote}
                onSendEmailChange={setSendEmail}
                onSendSmsChange={setSendSms}
                onNoteChange={setCheckoutNote}
              />

              {/* Interstate (IGST) toggle */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInterstate}
                    onChange={(e) => setIsInterstate(e.target.checked)}
                    className="h-3.5 w-3.5"
                  />
                  Interstate customer (apply IGST instead of CGST + SGST)
                </label>
                {isInterstate && (
                  <Input
                    value={customerStateCode}
                    onChange={(e) => setCustomerStateCode(e.target.value.toUpperCase())}
                    placeholder="Customer state code (e.g. KA, MH)"
                    className="h-8 text-xs uppercase"
                    maxLength={2}
                  />
                )}
              </div>

              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="h-8 text-xs"
              />
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          <Button variant="outline" onClick={onCancel} className="flex-1">Cancel</Button>
          <Button onClick={createInvoice} disabled={processor.processing || !builder.isValid || (soldPackages.length > 0 && !selectedDoctorId)} className="flex-1">
            {processor.processing ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
            {hasItems ? `Create — ₹${builder.totals.total.toFixed(0)}` : 'Create Invoice'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
