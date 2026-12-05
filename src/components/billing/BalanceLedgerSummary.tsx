import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { differenceInDays, format } from 'date-fns';
import { Clock, TrendingDown, Wallet, AlertTriangle } from 'lucide-react';
import type { BillingInvoice } from './PatientBillingSheet';

interface BalanceLedgerSummaryProps {
  invoices: BillingInvoice[];
}

interface AgingBucket {
  label: string;
  range: string;
  amount: number;
  count: number;
  colorClass: string;
}

export const BalanceLedgerSummary: React.FC<BalanceLedgerSummaryProps> = ({ invoices }) => {
  const today = new Date();

  const agingBuckets = useMemo<AgingBucket[]>(() => {
    const buckets = [
      { label: 'Current', range: '0-30 days', amount: 0, count: 0, colorClass: 'text-scoring-excellent' },
      { label: 'Overdue', range: '31-60 days', amount: 0, count: 0, colorClass: 'text-scoring-average' },
      { label: 'Aging', range: '61-90 days', amount: 0, count: 0, colorClass: 'text-scoring-poor' },
      { label: 'Critical', range: '90+ days', amount: 0, count: 0, colorClass: 'text-scoring-critical' },
    ];

    invoices.forEach(inv => {
      if (inv.status === 'paid' || inv.status === 'cancelled') return;
      const outstanding = inv.total_amount - (inv.paid_amount || 0);
      if (outstanding <= 0) return;
      const days = differenceInDays(today, new Date(inv.invoice_date));
      const idx = days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3;
      buckets[idx].amount += outstanding;
      buckets[idx].count += 1;
    });

    return buckets;
  }, [invoices]);

  const cumulativePayments = useMemo(() => {
    const allPayments: { date: string; amount: number; invoiceNumber: string }[] = [];
    invoices.forEach(inv => {
      (inv.payments || []).forEach((p: any) => {
        allPayments.push({
          date: p.payment_date || p.created_at,
          amount: p.amount,
          invoiceNumber: inv.invoice_number,
        });
      });
    });
    allPayments.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let running = 0;
    return allPayments.map(p => {
      running += p.amount;
      return { ...p, cumulative: running };
    });
  }, [invoices]);

  const invoiceLedger = useMemo(() => {
    return invoices
      .filter(inv => inv.status !== 'cancelled')
      .sort((a, b) => new Date(a.invoice_date).getTime() - new Date(b.invoice_date).getTime())
      .map(inv => ({
        id: inv.id,
        number: inv.invoice_number,
        date: inv.invoice_date,
        total: inv.total_amount,
        paid: inv.paid_amount || 0,
        outstanding: inv.total_amount - (inv.paid_amount || 0),
        status: inv.status,
      }));
  }, [invoices]);

  const totalOutstanding = agingBuckets.reduce((s, b) => s + b.amount, 0);

  return (
    <div className="space-y-4">
      {/* Aging Analysis */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-scoring-average" />
            Aging Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-3">
          <div className="grid grid-cols-2 gap-2">
            {agingBuckets.map(bucket => (
              <div key={bucket.label} className="p-2.5 rounded-lg border border-border bg-muted/20">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{bucket.label}</p>
                <p className="text-[10px] text-muted-foreground">{bucket.range}</p>
                <p className={`text-base font-bold mt-0.5 ${bucket.colorClass}`}>
                  ₹{bucket.amount.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-muted-foreground">{bucket.count} invoice{bucket.count !== 1 ? 's' : ''}</p>
              </div>
            ))}
          </div>
          {totalOutstanding > 0 && (
            <div className="mt-3 p-2 rounded-lg bg-scoring-average/5 border border-scoring-average/20">
              <div className="flex justify-between items-center">
                <span className="text-xs text-muted-foreground">Total Outstanding</span>
                <span className="text-sm font-bold text-scoring-average">₹{totalOutstanding.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Outstanding Balance by Invoice */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Wallet className="h-4 w-4 text-primary" />
            Invoice Ledger
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[280px]">
            <div className="divide-y divide-border">
              {invoiceLedger.map(row => (
                <div key={row.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-mono font-medium text-foreground truncate">{row.number}</p>
                    <p className="text-[10px] text-muted-foreground">{format(new Date(row.date), 'dd MMM yyyy')}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-foreground">₹{row.total.toLocaleString('en-IN')}</p>
                    {row.outstanding > 0 ? (
                      <p className="text-[10px] text-scoring-average">Due: ₹{row.outstanding.toLocaleString('en-IN')}</p>
                    ) : (
                      <p className="text-[10px] text-scoring-excellent">Paid</p>
                    )}
                  </div>
                </div>
              ))}
              {invoiceLedger.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">No invoices</p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Cumulative Payments Timeline */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-scoring-excellent" />
            Payment Timeline
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[250px]">
            <div className="divide-y divide-border">
              {cumulativePayments.map((p, i) => (
                <div key={i} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] text-muted-foreground">{format(new Date(p.date), 'dd MMM yyyy')}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{p.invoiceNumber}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-medium text-scoring-excellent">+₹{p.amount.toLocaleString('en-IN')}</p>
                    <p className="text-[10px] text-muted-foreground">Bal: ₹{p.cumulative.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              ))}
              {cumulativePayments.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">No payments recorded</p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
