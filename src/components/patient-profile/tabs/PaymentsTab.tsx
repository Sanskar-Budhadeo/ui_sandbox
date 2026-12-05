import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { formatRoundedINR as inr } from '@/shared/lib/formatters';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Banknote, CreditCard, Smartphone, Wallet, Landmark, Receipt } from 'lucide-react';
import EntityDetailSheet from '../EntityDetailSheet';

interface Props { patientId: string; appointmentId?: string | null; }

const methodIcon = (m?: string) => {
  const k = (m || '').toLowerCase();
  if (k.includes('cash')) return Banknote;
  if (k.includes('card')) return CreditCard;
  if (k.includes('upi')) return Smartphone;
  if (k.includes('wallet')) return Wallet;
  if (k.includes('bank') || k.includes('neft') || k.includes('transfer')) return Landmark;
  return Receipt;
};

const PaymentsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [detail, setDetail] = useState<any | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['patient-payments-tab', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('payments')
        .select('id, amount, payment_method, payment_date, status, invoice_id, notes, payment_reference, is_refund, invoices!inner(invoice_number, patient_id, clinic_id)')
        .eq('invoices.patient_id', patientId).eq('invoices.clinic_id', clinicId)
        .order('payment_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const c = useTabListControls<any>(data, { getSearchText: (p) => `${p.invoices?.invoice_number || ''} ${p.payment_reference || ''} ${p.payment_method || ''}`, getStatus: (p) => p.payment_method });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading payments...</div>;
  if (error) return <div className="text-sm text-scoring-poor">Failed to load payments: {(error as any)?.message}</div>;

  const list = (data || []) as any[];
  const received = list.filter(p => !p.is_refund).reduce((s, p) => s + Number(p.amount || 0), 0);
  const refunded = list.filter(p => p.is_refund).reduce((s, p) => s + Number(p.amount || 0), 0);
  const byMethod = (Object.entries(list.reduce((acc: Record<string, number>, p) => {
    if (p.is_refund) return acc;
    const k = p.payment_method || 'other'; acc[k] = (acc[k] || 0) + Number(p.amount || 0); return acc;
  }, {} as Record<string, number>)) as [string, number][]).sort((a, b) => b[1] - a[1]);
  const methods = Object.keys(countBy(data, (p: any) => p.payment_method)).filter(k => k && k !== 'all');

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Payment Ledger ({list.length})</h3>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="text-xs text-muted-foreground">Received</div>
          <div className="text-xl font-semibold tabular-nums text-scoring-excellent">{inr(received)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="text-xs text-muted-foreground">Refunded</div>
          <div className={`text-xl font-semibold tabular-nums ${refunded ? 'text-scoring-poor' : 'text-foreground'}`}>{inr(refunded)}</div>
        </div>
        <div className="col-span-2 rounded-xl border border-border bg-card p-3">
          <div className="text-xs text-muted-foreground mb-1.5">By method</div>
          <div className="flex h-2 w-full rounded-full overflow-hidden bg-muted">
            {byMethod.map(([m, v], i) => (
              <div key={m} className="h-full bg-primary" style={{ width: `${received ? (v / received) * 100 : 0}%`, opacity: 1 - i * 0.2 }} />
            ))}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
            {byMethod.map(([m, v]) => <span key={m} className="capitalize text-muted-foreground">{m.replace(/_/g, ' ')} <span className="font-semibold text-foreground">{inr(v)}</span></span>)}
          </div>
        </div>
      </div>

      <TabFilterBar search={c.search} onSearch={c.setSearch} placeholder="Search invoice # or reference" status={c.status} onStatus={c.setStatus}
        statusOptions={methods.map(m => ({ value: m, label: m.replace(/_/g, ' ') }))} counts={countBy(data, (p: any) => p.payment_method)} />

      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {c.paginatedData.map((p: any) => {
          const Icon = methodIcon(p.payment_method);
          return (
            <button key={p.id} onClick={() => setDetail(p)} className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/40 transition-colors">
              <span className={`grid place-items-center h-9 w-9 rounded-full ${p.is_refund ? 'bg-scoring-poor/10 text-scoring-poor' : 'bg-accent text-accent-foreground'}`}><Icon className="h-4 w-4" /></span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground capitalize">{p.is_refund ? 'Refund · ' : ''}{p.payment_method?.replace(/_/g, ' ') || 'Payment'}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {p.payment_date ? format(new Date(p.payment_date), 'dd MMM yyyy') : '—'} · {p.invoices?.invoice_number || 'Invoice'}{p.payment_reference ? ` · Ref ${p.payment_reference}` : ''}
                </div>
              </div>
              <div className={`text-sm font-semibold tabular-nums ${p.is_refund ? 'text-scoring-poor' : 'text-foreground'}`}>{p.is_refund ? '−' : ''}{inr(Number(p.amount || 0))}</div>
            </button>
          );
        })}
        {!c.filtered.length && <p className="text-center text-sm text-muted-foreground py-8">No payments found</p>}
      </div>
      <TabPager currentPage={c.currentPage} pageSize={c.pageSize} totalItems={c.totalItems} onPageChange={c.setCurrentPage} />

      <EntityDetailSheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}
        title={`Payment · ${detail?.invoices?.invoice_number || ''}`}
        subtitle={detail?.payment_date ? format(new Date(detail.payment_date), 'dd MMM yyyy') : ''}
        entity={detail} type="payment" />
    </div>
  );
};

export default PaymentsTab;
