import React, { useState } from 'react';
import { formatRoundedINR as inr } from '@/shared/lib/formatters';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format, differenceInDays } from 'date-fns';
import { Plus, Eye, History, IndianRupee } from 'lucide-react';
import { InvoiceViewDialog } from '@/components/calendar/InvoiceViewDialog';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PatientBillingSheet } from '@/components/billing/PatientBillingSheet';
import { useLocation } from 'react-router-dom';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { useClinic } from '@/hooks/useClinic';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { useOptionalBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { useOptionalBranchContext } from '@/contexts/BranchContext';

interface Props { patientId: string; appointmentId?: string | null; }

const InvoicesTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const navigate = useNavigate();
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const qc = useQueryClient();
  const [payInvoice, setPayInvoice] = useState<any | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [billingOpen, setBillingOpen] = useState(false);
  const location = useLocation();
  const inAdmin = location.pathname.startsWith('/clinic-admin');
  const { clinic } = useClinic();
  const permissions = useClinicActionPermissions(clinic?.id);
  const [createOpen, setCreateOpen] = useState(false);
  const adminBranch = useOptionalBranchFilter();
  const doctorBranch = useOptionalBranchContext();
  const { data: visitBranch } = useQuery({
    queryKey: ['patient-invoice-visit-branch', clinic?.id, patientId, appointmentId],
    enabled: !!clinic?.id && !!appointmentId,
    queryFn: async () => {
      const { data, error } = await supabase.from('appointments').select('branch_id')
        .eq('id', appointmentId || '').eq('patient_id', patientId).eq('clinic_id', clinic?.id || '').maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const portalBranchId = adminBranch?.selectedBranchId ?? doctorBranch?.selectedBranchId;
  const branchId = visitBranch?.branch_id || (portalBranchId && portalBranchId !== 'all' ? portalBranchId : null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['patient-invoices-tab', patientId, clinic?.id],
    enabled: !!clinic?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('invoices')
        .select(`*, items:invoice_items(*), payments(*)`)
        .eq('patient_id', patientId)
        .eq('clinic_id', clinic?.id || '')
        .order('invoice_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const c = useTabListControls<any>(data, { getSearchText: (i) => `${i.invoice_number || ''} ${(i.items || []).map((x: any) => x.item_name || x.description || '').join(' ')}`, getStatus: (i) => i.payment_status });
  const { branding } = useClinicBranding(selectedInvoice?.clinic_id);

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading invoices...</div>;
  if (error) return <div role="alert" className="space-y-2 text-sm text-destructive"><p>Could not load invoices.</p><Button variant="outline" onClick={() => void refetch()}>Retry</Button></div>;

  const statusColors: Record<string, string> = {
    paid: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30',
    pending: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
    partially_paid: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
    refunded: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30',
  };

  const calc = (inv: any) => {
    const payments = [...(inv.payments || [])].sort((a: any, b: any) =>
      new Date(a.payment_date || a.created_at).getTime() - new Date(b.payment_date || b.created_at).getTime());
    const paidSum = payments.reduce((s: number, p: any) => s + (p.is_refund ? -Number(p.amount || 0) : Number(p.amount || 0)), 0);
    const total = Number(inv.total_amount || 0);
    const paid = Number(inv.paid_amount || 0) || paidSum;
    const balance = inv.payment_status === 'refunded' ? 0 : Math.max(total - paid, 0);
    return { payments, total, paid, balance };
  };

  const all = (data || []).map((i: any) => ({ i, ...calc(i) }));
  const billed = all.reduce((s, x) => s + x.total, 0);
  const paidTotal = all.reduce((s, x) => s + x.paid, 0);
  const due = all.reduce((s, x) => s + x.balance, 0);
  const overdue = all.filter(x => x.balance > 0 && differenceInDays(new Date(), new Date(x.i.invoice_date || x.i.created_at)) > 30).length;

  const collect = (inv?: any) => {
    if (!inAdmin) { setCreateOpen(true); return; }
    navigate(`/clinic-admin/billing?patientId=${patientId}${inv ? `&invoiceId=${inv.id}` : ''}${appointmentId ? `&appointmentId=${appointmentId}` : ''}`);
  };

  return (
    <div className="space-y-4">
      <QuickInvoiceSheet open={createOpen} onOpenChange={setCreateOpen} clinicId={clinic?.id || ''}
        branchId={branchId}
        patientId={patientId} appointmentId={appointmentId || undefined}
        onInvoiceCreated={() => { setCreateOpen(false); qc.invalidateQueries(); }} />
      <Sheet open={billingOpen} onOpenChange={(o) => { setBillingOpen(o); if (!o) qc.invalidateQueries({ queryKey: ['patient-invoices-tab', patientId] }); }}>
        <SheetContent side="right" className="w-full sm:max-w-3xl overflow-y-auto">
          <SheetHeader><SheetTitle>Billing</SheetTitle></SheetHeader>
          <PatientBillingSheet patientId={patientId} appointmentId={appointmentId || undefined} clinicId={clinic?.id} inline />
        </SheetContent>
      </Sheet>
      <QuickCollectSheet
        open={!!payInvoice}
        onOpenChange={(o) => { if (!o) setPayInvoice(null); }}
        invoiceId={payInvoice?.id} clinicId={clinic?.id} patientId={patientId}
        onCollected={() => { setPayInvoice(null); qc.invalidateQueries({ queryKey: ['patient-invoices-tab', patientId] }); qc.invalidateQueries(); }}
      />
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Invoices ({data?.length || 0})</h3>
        {permissions.canCreateInvoice && <Button size="sm" onClick={() => collect()}><Plus className="h-4 w-4 mr-1" />New Invoice</Button>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { l: 'Total billed', v: inr(billed), t: 'text-foreground' },
          { l: 'Paid', v: inr(paidTotal), t: 'text-scoring-excellent' },
          { l: 'Due', v: inr(due), t: due > 0 ? 'text-scoring-average' : 'text-foreground', warn: due > 0 },
          { l: 'Overdue (30+ days)', v: overdue, t: overdue > 0 ? 'text-scoring-poor' : 'text-foreground', warn: overdue > 0 },
        ].map(k => (
          <div key={k.l} className={`rounded-xl border p-3 ${k.warn ? 'border-scoring-average/40 bg-scoring-average/10' : 'border-border bg-card'}`}>
            <div className="text-xs text-muted-foreground">{k.l}</div>
            <div className={`text-xl font-semibold tabular-nums ${k.t}`}>{k.v}</div>
          </div>
        ))}
      </div>

      <TabFilterBar search={c.search} onSearch={c.setSearch} placeholder="Search invoice # or item" status={c.status} onStatus={c.setStatus} statusOptions={[{value:'pending',label:'Unpaid'},{value:'partially_paid',label:'Partial'},{value:'paid',label:'Paid'},{value:'refunded',label:'Refunded'}]} counts={countBy(data, (i: any) => i.payment_status)} />

      <div className="grid gap-3 md:grid-cols-2">
        {c.paginatedData.map((inv: any) => {
          const { payments, total, paid, balance } = calc(inv);
          const pct = total ? Math.min(100, Math.round((paid / total) * 100)) : 0;
          const items = (inv.items || []) as any[];
          const isOpen = !!expanded[inv.id];
          return (
            <div key={inv.id} className="rounded-2xl border border-border bg-card p-4 space-y-3 hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground font-mono text-sm">{inv.invoice_number || 'Draft invoice'}</div>
                  <div className="text-xs text-muted-foreground">{format(new Date(inv.invoice_date || inv.created_at), 'dd MMM yyyy')} · {items.length} item{items.length === 1 ? '' : 's'}</div>
                </div>
                <Badge variant="outline" className={`text-xs capitalize shrink-0 ${statusColors[inv.payment_status] || ''}`}>{inv.payment_status?.replace(/_/g, ' ')}</Badge>
              </div>
              {items.length > 0 && (
                <p className="text-xs text-muted-foreground truncate">{items.slice(0, 3).map(x => x.item_name || x.description).filter(Boolean).join(' · ')}{items.length > 3 ? ` +${items.length - 3} more` : ''}</p>
              )}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Paid {inr(paid)} of {inr(total)}</span>
                  {balance > 0 ? <span className="font-semibold text-scoring-average">{inr(balance)} due</span> : <span className="text-scoring-excellent">Settled</span>}
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
              </div>
              {isOpen && (
                <div className="rounded-xl border border-border divide-y divide-border">
                  {payments.length === 0 ? <p className="p-2 text-xs text-muted-foreground">No payments recorded yet.</p> : payments.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 p-2 text-xs">
                      <span>{format(new Date(p.payment_date || p.created_at), 'dd MMM yyyy')}</span>
                      <span className="capitalize text-muted-foreground">{p.payment_method?.replace(/_/g, ' ') || '—'}</span>
                      <span className={`font-semibold tabular-nums ${p.is_refund ? 'text-scoring-poor' : 'text-foreground'}`}>{p.is_refund ? '−' : ''}{inr(Number(p.amount || 0))}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="ghost" className="h-8" onClick={() => setExpanded(p => ({ ...p, [inv.id]: !p[inv.id] }))}>
                  <History className="h-3.5 w-3.5 mr-1" />{isOpen ? 'Hide payments' : `Payments (${payments.length})`}
                </Button>
                <Button size="sm" variant="outline" className="h-8" onClick={() => setSelectedInvoice(inv)}><Eye className="h-3.5 w-3.5 mr-1" />View</Button>
                {balance > 0 && permissions.canCreateInvoice && <Button size="sm" className="h-8" onClick={() => setPayInvoice(inv)}><IndianRupee className="h-3.5 w-3.5 mr-1" />Collect</Button>}
              </div>
            </div>
          );
        })}
        {!c.filtered.length && (
          <div className="md:col-span-2 text-center text-sm text-muted-foreground py-8 rounded-2xl border border-dashed border-border">No invoices found</div>
        )}
      </div>
      <TabPager currentPage={c.currentPage} pageSize={c.pageSize} totalItems={c.totalItems} onPageChange={c.setCurrentPage} />

      {selectedInvoice && (
        <InvoiceViewDialog open={!!selectedInvoice} onClose={() => setSelectedInvoice(null)} invoice={selectedInvoice} clinic={branding} />
      )}
    </div>
  );
};

export default InvoicesTab;
