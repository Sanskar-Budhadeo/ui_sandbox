import { useClinic } from '@/hooks/useClinic';
import NoirHeroCard from '../components/NoirHeroCard';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Share2, CalendarClock } from 'lucide-react';
import { format, isPast } from 'date-fns';
import EntityDetailSheet from '../EntityDetailSheet';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }

const ReferralsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [detail, setDetail] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({
    queryKey: ['patient-referrals-tab', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('referrals')
        .select('id, status, created_at, notes, follow_up_date')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      return data || [];
    },
  });

  const st = (r: any) => (r.status || 'pending').toLowerCase();
  const ctl = useTabListControls(data, { getSearchText: (r: any) => r.notes || '', getStatus: st, pageSize: 10 });
  const counts = countBy(data, st);
  const statuses = Object.keys(counts).filter((k) => k !== 'all' && k);
  const overdue = data.filter((r: any) => r.follow_up_date && isPast(new Date(r.follow_up_date)) && !['completed', 'converted', 'closed'].includes(st(r))).length;

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading referrals…</div>;

  return (
    <div className="space-y-4">
      <NoirHeroCard eyebrow="Referrals" value={data.length} caption="People referred by this patient" icon={Share2}
        stats={[{ label: 'Converted', value: (counts.converted || 0) + (counts.completed || 0) }, { label: 'Pending', value: counts.pending || 0 }, { label: 'Follow-ups overdue', value: overdue, warn: overdue > 0 }]} />

      <TabFilterBar search={ctl.search} onSearch={ctl.setSearch} placeholder="Search notes…"
        status={ctl.status} onStatus={ctl.setStatus} counts={counts}
        statusOptions={statuses.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />

      {!ctl.paginatedData.length ? (
        <Card className="rounded-2xl"><CardContent className="p-8 text-center">
          <Share2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No referrals found</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {ctl.paginatedData.map((r: any) => {
            const late = r.follow_up_date && isPast(new Date(r.follow_up_date)) && !['completed', 'converted', 'closed'].includes(st(r));
            return (
              <button key={r.id} type="button" onClick={() => setDetail(r)} className="text-left">
                <Card className="rounded-2xl hover:bg-muted/40 transition-colors h-full">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{format(new Date(r.created_at), 'dd MMM yyyy')}</span>
                      <Badge variant="outline" className="capitalize text-xs">{st(r)}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{r.notes || 'No notes'}</p>
                    {r.follow_up_date && (
                      <p className={`text-xs flex items-center gap-1 ${late ? 'text-destructive' : 'text-muted-foreground'}`}>
                        <CalendarClock className="h-3.5 w-3.5" /> Follow-up {format(new Date(r.follow_up_date), 'dd MMM yyyy')}{late ? ' · overdue' : ''}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      )}
      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />

      <EntityDetailSheet
        open={!!detail} onOpenChange={(o) => !o && setDetail(null)}
        title="Referral" subtitle={detail?.created_at ? format(new Date(detail.created_at), 'dd MMM yyyy') : ''}
        entity={detail} type="referral"
      />
    </div>
  );
};

export default ReferralsTab;
