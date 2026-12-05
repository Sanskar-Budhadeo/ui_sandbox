import RedeemOnInvoiceButton from '../components/RedeemOnInvoiceButton';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Star, Plus, Minus } from 'lucide-react';
import { format } from 'date-fns';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }


const PointsTab: React.FC<Props> = ({ patientId }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['patient-points-v2', patientId],
    queryFn: async () => {
      const { data: loyalty } = await supabase
        .from('patient_loyalty')
        .select('id, available_points, total_points, redeemed_points, tier, program_id, clinic_id')
        .eq('patient_id', patientId).maybeSingle();
      if (!loyalty) return { loyalty: null, txns: [] as any[], tiers: [] as { name: string; min: number }[] };
      let q = supabase.from('loyalty_programs').select('tier_config').eq('is_active', true).limit(1);
      q = loyalty.program_id ? q.eq('id', loyalty.program_id) : q.eq('clinic_id', loyalty.clinic_id as string);
      const { data: prog } = await q.maybeSingle();
      const raw: any[] = Array.isArray(prog?.tier_config) ? (prog!.tier_config as any[]) : [];
      const tiers = raw
        .map((t) => ({ name: String(t.name ?? t.tier ?? ''), min: Number(t.min_points ?? t.min ?? t.threshold ?? 0) }))
        .filter((t) => t.name).sort((a, b) => a.min - b.min);
      const { data: txns } = await supabase
        .from('loyalty_transactions')
        .select('id, points, transaction_type, description, created_at, balance_after')
        .eq('loyalty_id', loyalty.id).order('created_at', { ascending: false }).limit(500);
      return { loyalty, txns: txns || [], tiers };
    },
  });

  const l = data?.loyalty;
  const total = Number(l?.total_points || 0);
  const TIERS = data?.tiers || [];
  const idx = TIERS.reduce((a, t, i) => (total >= t.min ? i : a), -1);
  const tierName = idx >= 0 ? TIERS[idx].name : (l?.tier || (TIERS.length ? 'Not yet ranked' : 'No levels set'));
  const next = TIERS[idx + 1];
  const base = idx >= 0 ? TIERS[idx].min : 0;
  const pct = next ? Math.min(100, Math.round(((total - base) / Math.max(1, next.min - base)) * 100)) : 100;

  const kind = (t: any) => (Number(t.points) >= 0 && t.transaction_type !== 'redeem' ? 'earn' : 'redeem');
  const txns = data?.txns || [];
  const ctl = useTabListControls(txns, { getSearchText: (t: any) => t.description || '', getStatus: kind, pageSize: 10 });
  const counts = countBy(txns, kind);

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><RedeemOnInvoiceButton patientId={patientId} /></div>
      <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-6 shadow-xl">
        <div className="absolute -top-8 -right-8 h-36 w-36 rounded-full bg-emerald-500/25 blur-3xl animate-pulse" />
        <div className="relative flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-emerald-400">Loyalty Points</p>
            <p className="mt-3 text-4xl font-bold text-primary-foreground">{Number(l?.available_points || 0).toLocaleString()}</p>
            <p className="text-sm text-primary-foreground/60">Available to redeem</p>
          </div>
          <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 text-xs text-emerald-400 flex items-center gap-1">
            <Star className="h-3 w-3" /> {tierName}
          </span>
        </div>
        <div className="relative mt-5 space-y-1">
          <Progress value={pct} className="h-2 bg-emerald-500/10" />
          <p className="text-xs text-primary-foreground/60">
            {next ? `${(next.min - total).toLocaleString()} points to ${next.name}` : TIERS.length ? 'Top level reached' : 'Loyalty levels not set up for this clinic'}
            {' · '}Earned {total.toLocaleString()} · Redeemed {Number(l?.redeemed_points || 0).toLocaleString()}
          </p>
        </div>
      </div>

      <TabFilterBar search={ctl.search} onSearch={ctl.setSearch} placeholder="Search history…"
        status={ctl.status} onStatus={ctl.setStatus} counts={counts}
        statusOptions={[{ value: 'earn', label: 'Earned' }, { value: 'redeem', label: 'Redeemed' }]} />

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <Card className="rounded-2xl">
          <CardContent className="p-0 divide-y divide-border">
            {ctl.paginatedData.map((t: any) => {
              const earn = kind(t) === 'earn';
              return (
                <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <div className={`rounded-full p-2 ${earn ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {earn ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{t.description || (earn ? 'Points earned' : 'Points redeemed')}</p>
                    <p className="text-xs text-muted-foreground">{t.created_at && format(new Date(t.created_at), 'dd MMM yyyy')}</p>
                  </div>
                  <Badge variant={earn ? 'default' : 'secondary'}>{earn ? '+' : '−'}{Math.abs(Number(t.points))}</Badge>
                </div>
              );
            })}
            {!ctl.paginatedData.length && <p className="text-center text-sm text-muted-foreground py-8">No points activity yet</p>}
          </CardContent>
        </Card>
      )}
      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />
    </div>
  );
};

export default PointsTab;
