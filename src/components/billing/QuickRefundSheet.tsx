/**
 * QuickRefundSheet
 * Right-side sheet to create a refund against a paid / partially-paid invoice.
 * Mirrors the QuickInvoiceSheet shell used by the calendar header.
 */
import React, { useState, useEffect, useMemo } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Search, ChevronLeft, ExternalLink, RotateCcw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface QuickRefundSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefunded?: () => void;
  openRefundsHref?: string;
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
  patient?: { full_name: string; phone: string | null } | null;
}

const REFUND_CATEGORIES = [
  { value: 'service_issue', label: 'Service Issue' },
  { value: 'cancellation', label: 'Cancellation' },
  { value: 'duplicate_charge', label: 'Duplicate Charge' },
  { value: 'goodwill', label: 'Goodwill' },
  { value: 'other', label: 'Other' },
];

export const QuickRefundSheet: React.FC<QuickRefundSheetProps> = ({
  open,
  onOpenChange,
  onRefunded,
  openRefundsHref = '/clinic-admin/refunds',
}) => {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  const [amount, setAmount] = useState<number>(0);
  const [method, setMethod] = useState<'cash' | 'card' | 'upi' | 'bank_transfer'>('cash');
  const [category, setCategory] = useState('service_issue');
  const [reason, setReason] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!open || !clinic?.id || selected) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      let q = supabase
        .from('invoices')
        .select('id, invoice_number, invoice_date, total_amount, paid_amount, status, patient_id, clinic_id, patient:profiles!invoices_patient_id_fkey(full_name, phone)')
        .eq('clinic_id', clinic.id)
        .in('status', ['paid', 'partially_paid'])
        .order('invoice_date', { ascending: false })
        .limit(25);
      if (search.trim()) q = q.or(`invoice_number.ilike.%${search.trim()}%`);
      const { data, error } = await q;
      if (cancelled) return;
      if (error) {
        console.error(error);
        toast.error('Failed to load invoices');
      } else {
        setInvoices(((data as any[]) || []).filter((r) => (r.paid_amount || 0) > 0) as InvoiceRow[]);
      }
      setLoading(false);
    }, 200);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, clinic?.id, search, selected]);

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setSearch('');
      setAmount(0);
      setMethod('cash');
      setCategory('service_issue');
      setReason('');
    }
  }, [open]);

  const maxRefund = selected?.paid_amount || 0;

  useEffect(() => {
    if (selected) setAmount(maxRefund);
  }, [selected, maxRefund]);

  const generateRefundNumber = () => {
    const yr = new Date().getFullYear().toString().slice(-2);
    const seq = Date.now().toString().slice(-6);
    return `RFN-${yr}-${seq}`;
  };

  const handleRefund = async () => {
    if (!selected || !clinic?.id) return;
    if (amount <= 0 || amount > maxRefund + 0.001) {
      toast.error('Invalid refund amount');
      return;
    }
    setProcessing(true);
    try {
      const { error } = await supabase.from('refunds' as any).insert({
        clinic_id: clinic.id,
        invoice_id: selected.id,
        patient_id: selected.patient_id,
        refund_number: generateRefundNumber(),
        refund_amount: amount,
        refund_method: method,
        refund_reason: reason || null,
        refund_category: category,
        status: 'pending',
        requested_by: user?.id,
      } as any);
      if (error) throw error;
      toast.success('Refund request created');
      onRefunded?.();
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || 'Refund failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-4 border-b">
          <SheetTitle className="flex items-center gap-2 text-base">
            {selected && (
              <button onClick={() => setSelected(null)} className="hover:bg-muted rounded p-1 -ml-1">
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <RotateCcw className="w-4 h-4 text-amber-600" /> Process Refund
          </SheetTitle>
          <SheetDescription className="text-xs">
            {selected ? 'Create a refund request for this invoice.' : 'Pick a paid invoice to refund.'}
          </SheetDescription>
        </SheetHeader>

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
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : invoices.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-10">No paid invoices found.</p>
              ) : (
                <ul className="space-y-2">
                  {invoices.map((inv) => (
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
                            <div className="text-sm font-semibold text-scoring-excellent">₹{(inv.paid_amount || 0).toFixed(2)}</div>
                            <div className="text-[10px] text-muted-foreground">paid</div>
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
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
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span className="text-scoring-excellent">Paid Amount</span>
                  <span className="text-scoring-excellent">₹{maxRefund.toFixed(2)}</span>
                </div>
              </div>

              <div>
                <Label className="text-sm mb-2 block">Refund Amount</Label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-muted-foreground">₹</span>
                  <Input
                    type="number"
                    className="pl-7 text-lg font-semibold"
                    value={amount || ''}
                    onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                    max={maxRefund}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1">Max: ₹{maxRefund.toFixed(2)}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-sm mb-2 block">Refund Method</Label>
                  <Select value={method} onValueChange={(v) => setMethod(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="card">Card</SelectItem>
                      <SelectItem value="upi">UPI</SelectItem>
                      <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm mb-2 block">Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {REFUND_CATEGORIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-sm mb-2 block">Reason</Label>
                <Textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe the reason for the refund…"
                />
              </div>
            </>
          )}
        </div>

        <div className="border-t px-6 py-3 flex items-center justify-between gap-2">
          <a
            href={openRefundsHref}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3" /> Open Refunds page
          </a>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
            {selected && (
              <Button
                size="sm"
                onClick={handleRefund}
                disabled={processing || amount <= 0 || amount > maxRefund + 0.001}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {processing ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing…</>
                ) : (
                  <>Refund ₹{amount.toFixed(2)}</>
                )}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default QuickRefundSheet;
