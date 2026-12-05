import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { IndianRupee, TrendingUp, AlertCircle } from 'lucide-react';
import type { BillingInvoice } from './PatientBillingSheet';

interface RevenueSummaryCardProps {
  totalRevenue: number;
  totalOutstanding: number;
  invoices: BillingInvoice[];
}

export const RevenueSummaryCard: React.FC<RevenueSummaryCardProps> = ({
  totalRevenue,
  totalOutstanding,
  invoices,
}) => {
  const paidCount = invoices.filter(i => i.status === 'paid').length;
  const pendingCount = invoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled').length;

  return (
    <Card>
      <CardContent className="py-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-scoring-excellent/10 flex items-center justify-center">
            <TrendingUp className="h-4 w-4 text-scoring-excellent" />
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Total Revenue</p>
            <p className="text-lg font-bold text-foreground">₹{totalRevenue.toLocaleString('en-IN')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-scoring-average/10 flex items-center justify-center">
            <AlertCircle className="h-4 w-4 text-scoring-average" />
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Outstanding</p>
            <p className="text-lg font-bold text-scoring-average">₹{totalOutstanding.toLocaleString('en-IN')}</p>
          </div>
        </div>
        <div className="flex gap-4 text-xs text-muted-foreground pt-1 border-t border-border">
          <span><span className="font-semibold text-scoring-excellent">{paidCount}</span> Paid</span>
          <span><span className="font-semibold text-scoring-average">{pendingCount}</span> Pending</span>
          <span><span className="font-semibold text-foreground">{invoices.length}</span> Total</span>
        </div>
      </CardContent>
    </Card>
  );
};
