import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { SchedulerAppointment } from './types';
import { TipDistributionPanel, TipMode } from './TipDistributionPanel';
import { AddInvoiceDrawer } from './AddInvoiceDrawer';
import { X, Plus, Users } from 'lucide-react';
import { PaymentCollector, usePaymentProcessor } from '@/components/billing/core';
import type { PaymentMethod } from '@/components/billing/core';
import { groupOutstandingTotal } from '@/lib/billing/groupBillingTotals';
import { deductInvoiceStock } from '@/components/billing/core/deductInvoiceStock';

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount?: number;
  discountAmount?: number;
  providerId?: string;
  providerName?: string;
  services: { name: string; price: number }[];
}

interface GroupBillModalProps {
  open: boolean;
  onClose: () => void;
  initialAppointments: SchedulerAppointment[];
  clinicId: string;
  branchId?: string;
  onComplete: () => void;
}

export const GroupBillModal: React.FC<GroupBillModalProps> = ({
  open,
  onClose,
  initialAppointments,
  clinicId,
  branchId,
  onComplete,
}) => {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const collectionRef = useRef<string | null>(null);
  useEffect(() => { if (!open) collectionRef.current = null; }, [open]);
  const [addInvoiceOpen, setAddInvoiceOpen] = useState(false);

  // Tip state
  const [tipMode, setTipMode] = useState<TipMode>('proportional');
  const [tipPercentage, setTipPercentage] = useState(15);
  const [customTips, setCustomTips] = useState<Record<string, number>>({});
  const [totalTipAmount, setTotalTipAmount] = useState(0);

  // Fetch invoices for initial appointments
  useEffect(() => {
    if (open && initialAppointments.length > 0) {
      fetchAppointmentInvoices();
    }
  }, [open, initialAppointments]);

  const fetchAppointmentInvoices = async () => {
    setLoading(true);
    try {
      const appointmentIds = initialAppointments.map(a => a.id);
      
      const { data: invoiceData, error } = await supabase
        .from('invoices')
        .select('id, invoice_number, patient_id, subtotal, tax_amount, total_amount, paid_amount, discount_amount, token_id, doctor_id')
        .in('token_id', appointmentIds)
        .eq('clinic_id', clinicId)
        .in('status', ['pending', 'unpaid', 'partially_paid']);

      if (error) throw error;

      const invoicesRaw = (invoiceData || []) as any[];
      
      const patientIds = Array.from(new Set(invoicesRaw.map(inv => inv.patient_id).filter(Boolean)));
      const { data: profilesData } = patientIds.length > 0 
        ? await supabase.from('profiles').select('id, full_name').in('id', patientIds)
        : { data: [] as any[] };
      const profileMap = new Map((profilesData || []).map((p: any) => [p.id, p.full_name]));

      const doctorIds = Array.from(new Set(invoicesRaw.map(inv => inv.doctor_id).filter(Boolean)));
      const { data: doctorData } = doctorIds.length > 0
        ? await supabase.from('profiles').select('id, full_name').in('id', doctorIds)
        : { data: [] as any[] };
      const doctorMap = new Map((doctorData || []).map((d: any) => [d.id, d.full_name]));

      const invoiceIdList = invoicesRaw.map(inv => inv.id);
      const { data: itemsData } = invoiceIdList.length > 0
        ? await supabase.from('invoice_items').select('invoice_id, item_name, unit_price, quantity').in('invoice_id', invoiceIdList)
        : { data: [] as any[] };
      const itemsMap = new Map<string, any[]>();
      ((itemsData || []) as any[]).forEach((item: any) => {
        if (!itemsMap.has(item.invoice_id)) itemsMap.set(item.invoice_id, []);
        itemsMap.get(item.invoice_id)?.push(item);
      });

      const formattedInvoices: InvoiceItem[] = invoicesRaw.map((inv: any) => {
        const invItems = itemsMap.get(inv.id) || [];
        return {
          id: inv.id, invoiceNumber: inv.invoice_number, patientId: inv.patient_id,
          patientName: profileMap.get(inv.patient_id) || 'Unknown',
          subtotal: inv.subtotal || 0, taxAmount: inv.tax_amount || 0, totalAmount: inv.total_amount || 0, paidAmount: inv.paid_amount || 0, discountAmount: inv.discount_amount || 0,
          providerId: inv.doctor_id, providerName: doctorMap.get(inv.doctor_id) || 'Provider',
          services: invItems.map((item: any) => ({ name: item.item_name, price: item.unit_price * item.quantity })),
        };
      });

      setInvoices(formattedInvoices);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      toast({ title: 'Error', description: 'Failed to load invoice data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Calculate totals including tips
  const groupTotals = useMemo(() => {
    const subtotal = invoices.reduce((sum, inv) => sum + inv.subtotal, 0);
    const tax = invoices.reduce((sum, inv) => sum + inv.taxAmount, 0);
    let tips = 0;
    if (tipMode === 'proportional') tips = totalTipAmount;
    else if (tipMode === 'percentage') tips = (subtotal * tipPercentage) / 100;
    else tips = Object.values(customTips).reduce((sum, t) => sum + t, 0);
    const total = groupOutstandingTotal(invoices, tips);
    const paid = invoices.reduce((sum, invoice) => sum + (invoice.paidAmount || 0), 0);
    const discounts = invoices.reduce((sum, invoice) => sum + (invoice.discountAmount || 0), 0);
    return { subtotal, tax, tips, total, paid, discounts };
  }, [invoices, tipMode, tipPercentage, customTips, totalTipAmount]);

  // Unified payment processor
  const processor = usePaymentProcessor({ totalAmount: groupTotals.total });

  // Auto-set initial amount when totals change
  useEffect(() => {
    if (!loading && groupTotals.total > 0) {
      processor.setInitialAmount(groupTotals.total);
    }
  }, [groupTotals.total, loading]);

  // Get unique providers for tips
  const providers = useMemo(() => {
    const providerMap = new Map<string, { id: string; name: string; serviceAmount: number }>();
    invoices.forEach(inv => {
      if (inv.providerId) {
        const existing = providerMap.get(inv.providerId);
        if (existing) existing.serviceAmount += inv.subtotal;
        else providerMap.set(inv.providerId, { id: inv.providerId, name: inv.providerName || 'Provider', serviceAmount: inv.subtotal });
      }
    });
    return Array.from(providerMap.values());
  }, [invoices]);

  const handleRemoveInvoice = (invoiceId: string) => {
    if (invoices.length > 1) setInvoices(prev => prev.filter(inv => inv.id !== invoiceId));
  };

  const handleAddInvoice = (invoice: any) => {
    setInvoices(prev => [...prev, {
      id: invoice.id, invoiceNumber: invoice.invoice_number, patientId: invoice.patient_id,
      patientName: invoice.patient_name, subtotal: invoice.subtotal || 0, taxAmount: 0,
      totalAmount: invoice.total_amount || 0, paidAmount: invoice.paid_amount || 0, discountAmount: invoice.discount_amount || 0, services: invoice.services || [],
    }]);
  };

  const handleCompletePayment = async () => {
    if (processor.remaining > 0.01 && !processor.allowPartialPayment) {
      toast({ title: 'Insufficient payment', description: `Please collect ₹${processor.remaining.toFixed(2)} more`, variant: 'destructive' });
      return;
    }

    if (processing || !invoices.length) return;
    setProcessing(true);
    try {
      const tipRecords = providers.map(provider => {
        const amount = tipMode === 'custom' ? customTips[provider.id] || 0
          : tipMode === 'percentage' ? provider.serviceAmount * tipPercentage / 100
          : groupTotals.subtotal > 0 ? provider.serviceAmount / groupTotals.subtotal * totalTipAmount : 0;
        return { provider_id: provider.id, provider_name: provider.name, service_amount: provider.serviceAmount,
          tip_amount: Math.round(amount * 100) / 100 };
      });
      const last = tipRecords[tipRecords.length - 1];
      if (last) last.tip_amount = Math.round((last.tip_amount + groupTotals.tips - tipRecords.reduce((sum, tip) => sum + tip.tip_amount, 0)) * 100) / 100;
      collectionRef.current ??= crypto.randomUUID();
      const { data, error } = await supabase.rpc('collect_group_invoice_payment', {
        _clinic_id: clinicId, _branch_id: branchId && branchId !== 'all' ? branchId : null,
        _collection_id: collectionRef.current, _invoice_ids: invoices.map(invoice => invoice.id),
        _payments: processor.payments.filter(payment => payment.amount > 0).map(payment => ({
          method: payment.method, amount: Number(payment.amount.toFixed(2)), reference: payment.reference || null,
        })),
        _tip_amount: Number(groupTotals.tips.toFixed(2)), _tip_lines: tipRecords,
      });
      if (error) throw error;
      const saved = data as any;
      const { data: settled } = await supabase.from('invoices').select('id, invoice_number')
        .eq('clinic_id', clinicId).in('id', invoices.map(invoice => invoice.id)).eq('status', 'paid');
      for (const invoice of settled || []) {
        try { await deductInvoiceStock(invoice.id, clinicId, invoice.invoice_number); }
        catch (error) { console.error('Group payment stock deduction failed:', error); }
      }
      toast({ title: saved?.status === 'paid' ? 'Payment Complete' : 'Partial payment recorded',
        description: `₹${Number(saved?.paid_amount || 0).toLocaleString()} collected against ₹${Number(saved?.total_amount || 0).toLocaleString()}` });
      onComplete(); onClose();
    } catch (error) {
      console.error('Error processing group payment:', error);
      toast({ title: 'Error', description: 'Failed to process group payment', variant: 'destructive' });
    } finally { setProcessing(false); }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Group Bill
            </DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-hidden flex gap-4">
              {/* Left Panel - Invoices */}
              <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Invoices in Group</Label>
                  <Button type="button" variant="outline" size="sm" onClick={() => setAddInvoiceOpen(true)}>
                    <Plus className="h-4 w-4 mr-1" /> Add Invoice
                  </Button>
                </div>

                {invoices.map((invoice) => (
                  <div key={invoice.id} className="border rounded-lg p-3 bg-card">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{invoice.patientName}</p>
                        <p className="text-xs text-muted-foreground">{invoice.invoiceNumber}</p>
                        {invoice.services.length > 0 && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">
                            {invoice.services.map(s => s.name).join(', ')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">₹{invoice.totalAmount.toLocaleString()}</span>
                        {invoices.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => handleRemoveInvoice(invoice.id)}>
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Totals Summary */}
                <div className="border-t pt-3 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>₹{groupTotals.subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span>₹{groupTotals.tax.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tips</span>
                    <span className="text-scoring-excellent">₹{groupTotals.tips.toFixed(0)}</span>
                  </div>
                  {groupTotals.discounts > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Discounts</span><span>−₹{groupTotals.discounts.toFixed(2)}</span></div>}
                  {groupTotals.paid > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Previously paid</span><span>−₹{groupTotals.paid.toFixed(2)}</span></div>}
                  <div className="flex justify-between font-bold text-lg pt-2 border-t">
                    <span>Total</span>
                    <span>₹{groupTotals.total.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Right Panel - Unified Payment + Tips */}
              <div className="w-80 border-l pl-4 overflow-y-auto space-y-4">
                {/* Tip Distribution */}
                <TipDistributionPanel
                  providers={providers}
                  tipMode={tipMode}
                  tipPercentage={tipPercentage}
                  customTips={customTips}
                  totalTipAmount={totalTipAmount}
                  onTipModeChange={setTipMode}
                  onTipPercentageChange={setTipPercentage}
                  onCustomTipChange={(id, amount) => setCustomTips(prev => ({ ...prev, [id]: amount }))}
                  onTotalTipChange={setTotalTipAmount}
                />

                {/* Unified Payment Collector */}
                <PaymentCollector
                  payments={processor.payments}
                  amountDueNow={processor.amountDueNow}
                  paidAmount={processor.paidAmount}
                  remaining={processor.remaining}
                  processing={processing || processor.processing}
                  allowPartialPayment={processor.allowPartialPayment}
                  canSubmit={!processing && invoices.length > 0 && processor.canSubmit && processor.paidAmount > 0}
                  promoCodeInput={processor.promoCodeInput}
                  promoCodeApplied={processor.promoCodeApplied}
                  validatingPromo={processor.validatingPromo}
                  onAddMethod={processor.addPaymentMethod}
                  onUpdateAmount={processor.updatePaymentAmount}
                  onRemoveMethod={processor.removePaymentMethod}
                  onAllowPartialChange={processor.setAllowPartialPayment}
                  onPromoCodeChange={processor.setPromoCodeInput}
                  onValidatePromo={() => processor.validatePromoCode(groupTotals.subtotal)}
                  onClearPromo={processor.clearPromoCode}
                  onSubmit={handleCompletePayment}
                  availableMethods={['cash', 'card', 'upi'] as PaymentMethod[]}
                  submitLabel={`✓ Complete Payment — ₹${processor.paidAmount.toLocaleString()}`}
                  hideDiscount
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AddInvoiceDrawer
        open={addInvoiceOpen}
        onClose={() => setAddInvoiceOpen(false)}
        onAddInvoice={handleAddInvoice}
        excludeInvoiceIds={invoices.map(i => i.id)}
        clinicId={clinicId}
        branchId={branchId}
      />
    </>
  );
};
