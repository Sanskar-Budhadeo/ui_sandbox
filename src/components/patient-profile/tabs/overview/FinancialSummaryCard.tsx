import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Wallet, Receipt, Syringe } from 'lucide-react';
import { format } from 'date-fns';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown } from 'lucide-react';

interface Props {
  patientId: string;
}

export const FinancialSummaryCard: React.FC<Props> = ({ patientId }) => {
  const { data } = useQuery({
    queryKey: ['patient-overview-financials', patientId],
    queryFn: async () => {
      const [invRes, procRes] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, invoice_number, total_amount, paid_amount, balance_amount, payment_status, invoice_date, subtotal, tax_amount, discount_amount')
          .eq('patient_id', patientId)
          .order('invoice_date', { ascending: false }),
        supabase
          .from('procedure_bookings')
          .select('id, completed_sessions, total_sessions, clinic_procedures(procedure_name)')
          .eq('patient_id', patientId)
          .gt('completed_sessions', 0)
          .order('start_date', { ascending: false })
          .limit(5),
      ]);
      const invoices = (invRes.data as any[]) || [];
      const totalRevenue = invoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
      const last = invoices[0] || null;
      return {
        totalRevenue,
        invoiceCount: invoices.length,
        lastInvoice: last,
        procedures: (procRes.data as any[]) || [],
      };
    },
  });

  const totalRevenue = data?.totalRevenue || 0;
  const last = data?.lastInvoice;
  const procedures = data?.procedures || [];

  return (
    <Card className="border-border h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Wallet className="h-4 w-4 text-category-cosmetic" /> Financial Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-border bg-muted/20 p-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Total Revenue</p>
            <p className="text-base font-semibold text-foreground">₹{totalRevenue.toLocaleString()}</p>
          </div>
          <div className="rounded-md border border-border bg-muted/20 p-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Est. LTV</p>
            <p className="text-base font-semibold text-foreground">₹{totalRevenue.toLocaleString()}</p>
          </div>
        </div>

        {last ? (
          <Collapsible>
            <div className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
              <div className="flex items-center gap-2 min-w-0">
                <Receipt className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{last.invoice_number}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {format(new Date(last.invoice_date), 'dd MMM yyyy')} · ₹{Number(last.total_amount || 0).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge
                  variant="outline"
                  className={`text-[10px] capitalize ${
                    last.payment_status === 'paid'
                      ? 'border-scoring-excellent/40 text-scoring-excellent'
                      : 'border-scoring-average/40 text-scoring-average'
                  }`}
                >
                  {last.payment_status || 'pending'}
                </Badge>
                <CollapsibleTrigger className="text-muted-foreground hover:text-foreground">
                  <ChevronDown className="h-3.5 w-3.5" />
                </CollapsibleTrigger>
              </div>
            </div>
            <CollapsibleContent className="mt-1 px-2 py-1.5 rounded-md bg-muted/30 text-[11px] space-y-0.5">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>₹{Number(last.subtotal || 0).toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>₹{Number(last.tax_amount || 0).toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span>−₹{Number(last.discount_amount || 0).toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Paid</span><span>₹{Number(last.paid_amount || 0).toLocaleString()}</span></div>
              <div className="flex justify-between font-semibold"><span>Balance</span><span>₹{Number(last.balance_amount || 0).toLocaleString()}</span></div>
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <p className="text-xs text-muted-foreground">No invoices yet</p>
        )}

        <div className="pt-1 border-t border-border">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1.5 flex items-center gap-1.5">
            <Syringe className="h-3 w-3 text-category-medicine" /> Procedures Done
          </p>
          {procedures.length === 0 ? (
            <p className="text-xs text-muted-foreground">None completed</p>
          ) : (
            <ul className="space-y-1">
              {procedures.map((p: any) => (
                <li key={p.id} className="flex items-center justify-between text-xs">
                  <span className="truncate text-foreground">
                    {p.clinic_procedures?.procedure_name || 'Procedure'}
                  </span>
                  <span className="text-muted-foreground shrink-0 ml-2">
                    {p.completed_sessions}/{p.total_sessions || p.completed_sessions}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
