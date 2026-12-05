import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DollarSign, AlertTriangle, CheckCircle, Receipt } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';

interface BillingData {
  totalOutstanding: number;
  totalPaid: number;
  recentInvoices: Array<{
    id: string;
    invoiceNumber: string;
    date: string;
    total: number;
    status: string;
  }>;
}

interface PatientBillingSummaryProps {
  billing: BillingData;
}

const statusConfig: Record<string, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20' },
  pending: { label: 'Pending', className: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20' },
  overdue: { label: 'Overdue', className: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20' },
  partially_paid: { label: 'Partial', className: 'bg-category-cosmetic/10 text-category-cosmetic border-category-cosmetic/20' },
};

export const PatientBillingSummary: React.FC<PatientBillingSummaryProps> = ({ billing }) => {
  const getStatus = (status: string) => statusConfig[status] || statusConfig.pending;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
    >
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-scoring-excellent via-category-cosmetic to-scoring-average" />
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 rounded-lg bg-category-cosmetic/10 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-category-cosmetic" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Billing Summary</h3>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-scoring-excellent/5 border border-scoring-excellent/10 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <CheckCircle className="w-3.5 h-3.5 text-scoring-excellent" />
                <span className="text-[10px] text-muted-foreground uppercase font-medium">Paid</span>
              </div>
              <span className="text-lg font-bold text-foreground">₹{billing.totalPaid.toLocaleString()}</span>
            </div>
            <div className={`rounded-lg p-3 ${billing.totalOutstanding > 0 ? 'bg-scoring-poor/5 border border-scoring-poor/10' : 'bg-muted/30 border border-border'}`}>
              <div className="flex items-center gap-1.5 mb-1">
                <AlertTriangle className={`w-3.5 h-3.5 ${billing.totalOutstanding > 0 ? 'text-scoring-poor' : 'text-muted-foreground'}`} />
                <span className="text-[10px] text-muted-foreground uppercase font-medium">Outstanding</span>
              </div>
              <span className={`text-lg font-bold ${billing.totalOutstanding > 0 ? 'text-scoring-poor' : 'text-foreground'}`}>
                ₹{billing.totalOutstanding.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Recent Invoices */}
          {billing.recentInvoices.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider">Recent Invoices</p>
              {billing.recentInvoices.slice(0, 3).map((inv) => {
                const st = getStatus(inv.status);
                return (
                  <div key={inv.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <Receipt className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                      <span className="text-sm font-medium text-foreground truncate">{inv.invoiceNumber || 'INV'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">₹{inv.total.toLocaleString()}</span>
                      <Badge variant="outline" className={`text-[10px] ${st.className}`}>{st.label}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {billing.recentInvoices.length === 0 && (
            <div className="text-center py-3">
              <Receipt className="w-5 h-5 text-muted-foreground/30 mx-auto mb-1" />
              <p className="text-xs text-muted-foreground">No invoices yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
