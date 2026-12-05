import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Crown } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import EntityDetailSheet from '../EntityDetailSheet';

interface Props { patientId: string; appointmentId?: string | null; }

const MembershipsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [detail, setDetail] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['patient-memberships-tab', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('patient_memberships')
        .select('id, status, start_date, end_date, purchase_price, program_id, membership_programs(program_name, discount_percent)')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      return data || [];
    },
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading memberships…</div>;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Memberships ({data?.length || 0})</h3>
      {!data?.length && <p className="text-muted-foreground text-sm">No memberships found</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {data?.map((mem: any) => {
          const program = mem.membership_programs;
          const start = mem.start_date ? new Date(mem.start_date) : null;
          const end = mem.end_date ? new Date(mem.end_date) : null;
          const totalDays = start && end ? Math.max(1, differenceInDays(end, start)) : 0;
          const left = end ? differenceInDays(end, new Date()) : null;
          const pct = start && end ? Math.min(100, Math.max(0, Math.round((differenceInDays(new Date(), start) / totalDays) * 100))) : 0;
          const active = mem.status === 'active' && (left == null || left >= 0);
          return (
            <button key={mem.id} type="button"
              onClick={() => setDetail({ ...mem, program_name: program?.program_name, discount_percent: program?.discount_percent })}
              className={`relative overflow-hidden rounded-2xl p-5 text-left shadow-xl transition-transform hover:-translate-y-0.5 ${active ? 'bg-[#0a0a0a]' : 'bg-card border border-border'}`}>
              {active && <div className="absolute -top-8 -right-8 h-32 w-32 rounded-full bg-emerald-500/25 blur-3xl" />}
              <div className="relative flex items-start justify-between">
                <div>
                  <p className={`text-xs uppercase tracking-[0.3em] ${active ? 'text-emerald-400' : 'text-muted-foreground'}`}>Membership</p>
                  <p className={`mt-2 text-lg font-semibold ${active ? 'text-primary-foreground' : 'text-foreground'}`}>{program?.program_name || 'Membership'}</p>
                  {program?.discount_percent != null && (
                    <p className={`text-sm ${active ? 'text-emerald-400' : 'text-muted-foreground'}`}>{program.discount_percent}% off every visit</p>
                  )}
                </div>
                {active ? <Crown className="h-6 w-6 text-emerald-400" /> : <Badge variant="secondary" className="capitalize">{mem.status}</Badge>}
              </div>
              {start && end && (
                <div className="relative mt-4 space-y-1">
                  <Progress value={pct} className={`h-1.5 ${active ? 'bg-emerald-500/10' : ''}`} />
                  <p className={`text-xs ${active ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>
                    {format(start, 'dd MMM yyyy')} — {format(end, 'dd MMM yyyy')}
                    {left != null && (left >= 0 ? ` · ${left} days left` : ' · Expired')}
                  </p>
                </div>
              )}
              {mem.purchase_price != null && (
                <p className={`relative mt-2 text-xs ${active ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>Paid ₹{Number(mem.purchase_price).toLocaleString('en-IN')}</p>
              )}
            </button>
          );
        })}
      </div>

      <EntityDetailSheet
        open={!!detail} onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.program_name || 'Membership'} entity={detail} type="membership"
        hiddenKeys={['program_id', 'membership_programs']}
      />
    </div>
  );
};

export default MembershipsTab;
