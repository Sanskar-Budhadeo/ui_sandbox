import { useFamily } from '@/consumer/context/FamilyContext';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  IndianRupee, FileText, Receipt, Loader2, ChevronDown, ChevronUp,
  CreditCard, Wallet, CheckCircle2, AlertTriangle, Printer,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Consumer "Bills & Payments".
 * Shows outstanding balance, every invoice raised by the clinic, the line items
 * behind each bill and the receipts already recorded against it.
 */

interface InvoiceRow {
  id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  payment_status: string | null;
  notes: string | null;
  clinic_id: string;
}

const money = (n: number | null | undefined) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const paymentBadge = (inv: InvoiceRow) => {
  const balance = Number(inv.balance_amount || 0);
  if (inv.status === 'cancelled') return <Badge variant="outline">Cancelled</Badge>;
  if (balance <= 0) return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/25">Paid</Badge>;
  if (Number(inv.paid_amount || 0) > 0) return <Badge variant="secondary">Partly paid</Badge>;
  return <Badge variant="destructive">Unpaid</Badge>;
};

export default function MyBills() {
  const { user: authUser } = useAuth();
  const { activePatientId } = useFamily();
  const user = authUser ? { ...authUser, id: activePatientId || authUser.id } : authUser;
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['consumer-invoices', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('invoices')
        .select('id, invoice_number, invoice_date, due_date, total_amount, paid_amount, balance_amount, status, payment_status, notes, clinic_id')
        .eq('patient_id', user!.id)
        .order('invoice_date', { ascending: false });
      if (error) throw error;
      return (data || []) as InvoiceRow[];
    },
  });

  const { data: detail, isFetching: loadingDetail } = useQuery({
    queryKey: ['consumer-invoice-detail', expanded],
    enabled: !!expanded,
    queryFn: async () => {
      const [items, payments] = await Promise.all([
        supabase
          .from('invoice_items')
          .select('id, item_name, quantity, unit_price, total_amount')
          .eq('invoice_id', expanded!),
        supabase
          .from('payments')
          .select('id, payment_number, payment_date, amount, payment_method, is_refund')
          .eq('invoice_id', expanded!)
          .order('payment_date', { ascending: false }),
      ]);
      if (items.error) throw items.error;
      if (payments.error) throw payments.error;
      return { items: items.data || [], payments: payments.data || [] };
    },
  });

  const outstanding = useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'cancelled')
        .reduce((sum, i) => sum + Math.max(0, Number(i.balance_amount || 0)), 0),
    [invoices],
  );
  const totalBilled = useMemo(
    () => invoices.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + Number(i.total_amount || 0), 0),
    [invoices],
  );
  const dueInvoices = invoices.filter((i) => i.status !== 'cancelled' && Number(i.balance_amount || 0) > 0);
  const settled = invoices.filter((i) => i.status === 'cancelled' || Number(i.balance_amount || 0) <= 0);

  const payOnline = () => {
    toast.info('Online payment is being enabled', {
      description: 'Until then you can settle this bill at the clinic reception or from your wallet balance.',
    });
  };

  const renderInvoice = (inv: InvoiceRow) => {
    const isOpen = expanded === inv.id;
    const balance = Math.max(0, Number(inv.balance_amount || 0));
    return (
      <Card key={inv.id} className={cn('overflow-hidden', balance > 0 && 'border-destructive/30')}>
        <CardContent className="p-4">
          <button
            type="button"
            className="w-full text-left"
            onClick={() => setExpanded(isOpen ? null : inv.id)}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="font-medium truncate">{inv.invoice_number}</span>
                  {paymentBadge(inv)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {inv.invoice_date ? format(new Date(inv.invoice_date), 'dd MMM yyyy') : '—'}
                  {inv.due_date && balance > 0 ? ` · due ${format(new Date(inv.due_date), 'dd MMM yyyy')}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-semibold">{money(inv.total_amount)}</p>
                {balance > 0 && <p className="text-xs text-destructive">{money(balance)} due</p>}
              </div>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground mt-1" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground mt-1" />
              )}
            </div>
          </button>

          {isOpen && (
            <div className="mt-4">
              <Separator className="mb-4" />
              {loadingDetail && !detail ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Items</p>
                    <div className="space-y-1">
                      {(detail?.items || []).map((it: any) => (
                        <div key={it.id} className="flex items-center justify-between text-sm">
                          <span className="truncate pr-2">
                            {it.item_name}
                            {Number(it.quantity) > 1 ? ` × ${it.quantity}` : ''}
                          </span>
                          <span className="tabular-nums">{money(it.total_amount)}</span>
                        </div>
                      ))}
                      {(detail?.items || []).length === 0 && (
                        <p className="text-sm text-muted-foreground">No itemised lines on this bill.</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Receipts</p>
                    <div className="space-y-1">
                      {(detail?.payments || []).map((p: any) => (
                        <div key={p.id} className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2 truncate pr-2">
                            <Receipt className="h-3.5 w-3.5 text-muted-foreground" />
                            {p.payment_number || 'Receipt'} · {p.payment_method || '—'}
                            {p.is_refund ? ' (refund)' : ''}
                          </span>
                          <span className="tabular-nums">
                            {p.payment_date ? format(new Date(p.payment_date), 'dd MMM') : ''} · {money(p.amount)}
                          </span>
                        </div>
                      ))}
                      {(detail?.payments || []).length === 0 && (
                        <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
                      )}
                    </div>
                  </div>

                  {inv.notes && <p className="text-sm text-muted-foreground">{inv.notes}</p>}

                  <div className="flex flex-wrap gap-2">
                    {balance > 0 && (
                      <Button size="sm" onClick={payOnline}>
                        <CreditCard className="h-4 w-4 mr-2" />
                        Pay {money(balance)}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 max-w-3xl mx-auto">
      <Card className={cn(outstanding > 0 ? 'border-destructive/40' : 'border-border')}>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <IndianRupee className="h-4 w-4" />
            Outstanding balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold tabular-nums">{money(outstanding)}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {outstanding > 0 ? (
              <span className="inline-flex items-center gap-1 text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />
                {dueInvoices.length} bill{dueInvoices.length === 1 ? '' : 's'} awaiting payment
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                All bills settled
              </span>
            )}
            {' · '}
            {money(totalBilled)} billed lifetime
          </p>
          {outstanding > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              <Button onClick={payOnline}>
                <CreditCard className="h-4 w-4 mr-2" />
                Pay now
              </Button>
              <Button variant="outline" asChild>
                <a href="/wallet">
                  <Wallet className="h-4 w-4 mr-2" />
                  Wallet balance
                </a>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="due">
        <TabsList className="w-full">
          <TabsTrigger value="due" className="flex-1">
            Due ({dueInvoices.length})
          </TabsTrigger>
          <TabsTrigger value="settled" className="flex-1">
            Settled ({settled.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="due" className="space-y-3 mt-3">
          {dueInvoices.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nothing due right now.</p>
          ) : (
            dueInvoices.map(renderInvoice)
          )}
        </TabsContent>
        <TabsContent value="settled" className="space-y-3 mt-3">
          {settled.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No settled bills yet.</p>
          ) : (
            settled.map(renderInvoice)
          )}
        </TabsContent>
      </Tabs>

      {loadingDetail && (
        <p className="text-xs text-muted-foreground flex items-center gap-2">
          <Loader2 className="h-3 w-3 animate-spin" /> Loading bill details…
        </p>
      )}
    </div>
  );
}
