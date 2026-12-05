import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import RedeemOnInvoiceButton from '../components/RedeemOnInvoiceButton';
import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Wallet as WalletIcon, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { format } from 'date-fns';
import EntityDetailSheet from '../EntityDetailSheet';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const isCredit = (t: string) => ['credit', 'topup', 'top_up', 'refund', 'bonus', 'cashback'].includes((t || '').toLowerCase());

const WalletTab: React.FC<Props> = ({ patientId }) => {
  const { clinicId } = useClinicAdminAuth();
  const [detail, setDetail] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['patient-wallet-v2', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return null;
      const { data: w } = await supabase
        .from('patient_wallets').select('id, balance').eq('patient_id', patientId).eq('clinic_id', clinicId).maybeSingle();
      if (!w) return { balance: 0, txns: [] as any[] };
      const { data: txns } = await supabase
        .from('wallet_transactions')
        .select('id, amount, transaction_type, notes, created_at, balance_after')
        .eq('wallet_id', w.id).order('created_at', { ascending: false }).limit(500);
      return { balance: Number(w.balance || 0), txns: txns || [] };
    },
  });

  const txns = data?.txns || [];
  const totals = useMemo(() => {
    let inAmt = 0, outAmt = 0;
    txns.forEach((t: any) => { const a = Math.abs(Number(t.amount || 0)); isCredit(t.transaction_type) ? (inAmt += a) : (outAmt += a); });
    return { inAmt, outAmt };
  }, [txns]);

  const ctl = useTabListControls(txns, {
    getSearchText: (t: any) => `${t.notes || ''} ${t.transaction_type}`,
    getStatus: (t: any) => (isCredit(t.transaction_type) ? 'in' : 'out'),
    pageSize: 10,
  });
  const counts = countBy(txns, (t: any) => (isCredit(t.transaction_type) ? 'in' : 'out'));

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><RedeemOnInvoiceButton patientId={patientId} /></div>
      {/* Digital wallet card */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-6 shadow-xl">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-emerald-500/25 blur-3xl animate-pulse" />
        <div className="absolute bottom-0 left-10 h-24 w-24 rounded-full bg-emerald-500/15 blur-2xl" />
        <div className="relative flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-emerald-400">Medikno Wallet</p>
            <p className="mt-3 text-4xl font-bold text-primary-foreground">{inr(data?.balance || 0)}</p>
            <p className="text-sm text-primary-foreground/60">Available balance</p>
          </div>
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3">
            <WalletIcon className="h-6 w-6 text-emerald-400" />
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2">
            <p className="text-xs text-primary-foreground/60">Added</p>
            <p className="font-semibold text-emerald-400">{inr(totals.inAmt)}</p>
          </div>
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2">
            <p className="text-xs text-primary-foreground/60">Spent</p>
            <p className="font-semibold text-primary-foreground">{inr(totals.outAmt)}</p>
          </div>
        </div>
      </div>

      <TabFilterBar
        search={ctl.search} onSearch={ctl.setSearch} placeholder="Search notes…"
        status={ctl.status} onStatus={ctl.setStatus} counts={counts}
        statusOptions={[{ value: 'in', label: 'Money in' }, { value: 'out', label: 'Money out' }]}
      />

      {isLoading ? <p className="text-sm text-muted-foreground">Loading transactions…</p> : (
        <Card className="rounded-2xl">
          <CardContent className="p-0 divide-y divide-border">
            {ctl.paginatedData.map((t: any) => {
              const credit = isCredit(t.transaction_type);
              return (
                <button key={t.id} type="button" onClick={() => setDetail(t)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors">
                  <div className={`rounded-full p-2 ${credit ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {credit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium capitalize truncate">{t.notes || t.transaction_type}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(t.created_at), 'dd MMM yyyy, hh:mm a')}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${credit ? 'text-primary' : 'text-foreground'}`}>
                      {credit ? '+' : '−'}{inr(Math.abs(Number(t.amount)))}
                    </p>
                    {t.balance_after != null && <p className="text-xs text-muted-foreground">Bal {inr(Number(t.balance_after))}</p>}
                  </div>
                </button>
              );
            })}
            {!ctl.paginatedData.length && <p className="text-center text-sm text-muted-foreground py-8">No transactions found</p>}
          </CardContent>
        </Card>
      )}
      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />

      <EntityDetailSheet
        open={!!detail} onOpenChange={(o) => !o && setDetail(null)}
        title={`Wallet ${detail?.transaction_type || 'Transaction'}`}
        subtitle={detail?.created_at ? format(new Date(detail.created_at), 'dd MMM yyyy') : ''}
        entity={detail} type="wallet"
      />
    </div>
  );
};

export default WalletTab;
