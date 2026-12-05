import { loadClinicDoctors } from '@/lib/clinicDoctors';
import React, { useState } from 'react';
import { AnomalyBanner } from '@/clinic-admin/components/AnomalyBanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Stethoscope } from 'lucide-react';
import { CompareToggle } from '@/clinic-admin/components/CompareToggle';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { KpiTile } from '@/clinic-admin/components/charts/KpiTile';
import { TreemapChart } from '@/clinic-admin/components/charts/TreemapChart';
import { ParetoChart } from '@/clinic-admin/components/charts/ParetoChart';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { subDays, format } from 'date-fns';

const fmtNum = (n: number) => new Intl.NumberFormat('en-IN').format(n);

type Range = '30d' | '90d' | 'ytd';

export default function ClinicalQualityDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [range, setRange] = useState<Range>('30d');

  const from = range === 'ytd' ? new Date(new Date().getFullYear(), 0, 1) : subDays(new Date(), range === '30d' ? 30 : 90);
  const iso = (d: Date) => format(d, 'yyyy-MM-dd');

  const { data: clinical, isLoading } = useQuery({
    queryKey: ['clinical-quality', clinicId, selectedBranchId, range],
    enabled: !!clinicId,
    queryFn: async () => {
      const sb: any = supabase;

      // Resolve branches for this clinic to scope queries (procedure_sessions has no clinic_id)
      const { data: branchRows } = await sb
        .from('clinic_branches')
        .select('id')
        .eq('clinic_id', clinicId!);
      const branchIds = (branchRows || []).map((b: any) => b.id);
      const scopedBranchIds = selectedBranchId ? [selectedBranchId] : branchIds;

      // Bookings in scope
      let bookingsQ = sb
        .from('procedure_bookings')
        .select('id, doctor_id, branch_id, procedure_id');
      if (scopedBranchIds.length) bookingsQ = bookingsQ.in('branch_id', scopedBranchIds);
      const { data: bookings } = await bookingsQ;
      const bookingIds = (bookings || []).map((b: any) => b.id);
      const bookingMap = new Map((bookings || []).map((b: any) => [b.id, b]));

      // Resolve procedure names + categories from clinic_procedures
      const procedureIds = Array.from(
        new Set((bookings || []).map((b: any) => b.procedure_id).filter(Boolean)),
      );
      const { data: procs } = procedureIds.length
        ? await sb
            .from('clinic_procedures')
            .select('id, procedure_name, procedure_category')
            .in('id', procedureIds)
        : { data: [] as any[] };
      const procMap = new Map((procs || []).map((p: any) => [p.id, p]));

      // Sessions in scope
      let sessions: any[] = [];
      if (bookingIds.length) {
        const { data } = await sb
          .from('procedure_sessions')
          .select('id, status, scheduled_date, completed_at, booking_id')
          .gte('scheduled_date', iso(from))
          .in('booking_id', bookingIds);
        sessions = (data || []).map((s: any) => {
          const b: any = bookingMap.get(s.booking_id);
          const p: any = b ? procMap.get(b.procedure_id) : null;
          return {
            ...s,
            doctor_id: b?.doctor_id,
            branch_id: b?.branch_id,
            procedure_name: p?.procedure_name || '—',
            treatment_category: p?.procedure_category || 'Uncategorized',
          };
        });
      }

      // Doctor breakdown: sessions, completion %, top procedure
      const doctorIds = Array.from(new Set(sessions.map((s: any) => s.doctor_id).filter(Boolean)));
      const docRows = doctorIds.length ? await loadClinicDoctors(clinicId) : [];
      const docMap = new Map(docRows.flatMap(d => [[d.id, d.full_name], [d.user_id, d.full_name]] as [string, string][]));
      const doctorAgg = new Map<string, { name: string; total: number; completed: number; procs: Map<string, number> }>();
      for (const s of sessions) {
        if (!s.doctor_id) continue;
        const e = doctorAgg.get(s.doctor_id) || { name: (docMap.get(s.doctor_id) as string) || 'Unknown', total: 0, completed: 0, procs: new Map<string, number>() };
        e.total += 1;
        if (s.status === 'completed') e.completed += 1;
        e.procs.set(s.procedure_name, (e.procs.get(s.procedure_name) || 0) + 1);
        doctorAgg.set(s.doctor_id, e);
      }
      const doctors = Array.from(doctorAgg.entries()).map(([id, d]) => {
        const topProc = Array.from(d.procs.entries()).sort((a, b) => b[1] - a[1])[0];
        return {
          id,
          name: d.name,
          total: d.total,
          completed: d.completed,
          completionRate: d.total ? (d.completed / d.total) * 100 : 0,
          topProcedure: topProc ? `${topProc[0]} (${topProc[1]})` : '—',
        };
      }).sort((a, b) => b.total - a.total);

      // Patient feedback for NPS proxy
      const { data: feedback } = await sb
        .from('patient_feedback')
        .select('overall_rating, created_at')
        .eq('clinic_id', clinicId!)
        .gte('created_at', iso(from));

      // Photos & consent proxy (tables may not exist — swallow errors)
      const photosRes = await sb
        .from('procedure_session_photos')
        .select('id, session_id, photo_type')
        .gte('created_at', iso(from))
        .then((r: any) => r, () => ({ data: [] }));
      const photos = photosRes?.data || [];

      const consentsRes = await sb
        .from('digital_consents')
        .select('id, status, created_at')
        .eq('clinic_id', clinicId!)
        .gte('created_at', iso(from))
        .then((r: any) => r, () => ({ data: [] }));
      const consents = consentsRes?.data || [];


      // Mix by treatment_category
      const mix = new Map<string, number>();
      sessions.forEach((s: any) => {
        mix.set(s.treatment_category, (mix.get(s.treatment_category) || 0) + 1);
      });

      // Top procedures
      const proc = new Map<string, number>();
      sessions.forEach((s: any) => {
        proc.set(s.procedure_name, (proc.get(s.procedure_name) || 0) + 1);
      });

      const totalSessions = sessions.length;
      const completedSessions = sessions.filter((s: any) => s.status === 'completed').length;
      const completionRate = totalSessions ? (completedSessions / totalSessions) * 100 : 0;

      const ratings = (feedback || []).map((f: any) => Number(f.overall_rating || 0)).filter((n: number) => n > 0);
      const promoters = ratings.filter((r) => r >= 9).length;
      const detractors = ratings.filter((r) => r <= 6).length;
      const nps = ratings.length ? Math.round(((promoters - detractors) / ratings.length) * 100) : null;
      const avgRating = ratings.length ? (ratings.reduce((s, r) => s + r, 0) / ratings.length).toFixed(1) : '—';

      const beforePhotos = (photos || []).filter((p: any) => /before/i.test(p.photo_type || '')).length;
      const afterPhotos = (photos || []).filter((p: any) => /after/i.test(p.photo_type || '')).length;
      const photoCompliance = beforePhotos ? Math.round((afterPhotos / beforePhotos) * 100) : null;

      const signedConsents = (consents || []).filter((c: any) => c.status === 'signed' || c.status === 'completed').length;
      const consentCompliance = (consents || []).length ? Math.round((signedConsents / (consents || []).length) * 100) : null;

      return {
        sessions,
        totalSessions,
        completedSessions,
        completionRate,
        mix: Array.from(mix.entries()).map(([name, size]) => ({ name, size })),
        topProcedures: Array.from(proc.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10),
        nps,
        avgRating,
        npsBase: ratings.length,
        beforePhotos,
        afterPhotos,
        photoCompliance,
        consentCompliance,
        consentBase: (consents || []).length,
        doctors,
      };
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="sr-only">
            <Stethoscope className="w-6 h-6 text-primary" />
            Clinical Quality Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">Dermatology-specific quality, outcome and compliance signals.</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <CompareToggle />
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Select value={range} onValueChange={(v) => setRange(v as Range)}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="ytd">Year to date</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <AnomalyBanner metrics={['no_show_rate']} />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile label="Total Sessions" value={fmtNum(clinical?.totalSessions || 0)} />
        <KpiTile label="Completed" value={fmtNum(clinical?.completedSessions || 0)} hint={`${(clinical?.completionRate || 0).toFixed(1)}% completion`} tone={(clinical?.completionRate || 0) > 80 ? 'good' : 'warn'} />
        <KpiTile label="NPS (proxy)" value={clinical?.nps === null || clinical?.nps === undefined ? '—' : `${clinical.nps}`} hint={`from ${clinical?.npsBase || 0} responses`} tone={clinical?.nps && clinical.nps > 50 ? 'good' : clinical?.nps && clinical.nps < 0 ? 'bad' : 'default'} />
        <KpiTile label="Avg Rating" value={`${clinical?.avgRating ?? '—'}`} hint="/ 10" />
        <KpiTile label="Photo capture" value={clinical?.photoCompliance === null ? '—' : `${clinical?.photoCompliance}%`} hint={`${clinical?.beforePhotos || 0} before · ${clinical?.afterPhotos || 0} after`} tone={(clinical?.photoCompliance || 0) > 70 ? 'good' : 'warn'} />
        <KpiTile label="Consent signed" value={clinical?.consentCompliance === null ? '—' : `${clinical?.consentCompliance}%`} hint={`${clinical?.consentBase || 0} consents`} tone={(clinical?.consentCompliance || 0) > 90 ? 'good' : 'warn'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Condition / Category Mix</CardTitle></CardHeader>
          <CardContent>
            {clinical?.mix?.length ? <TreemapChart data={clinical.mix} valueFormatter={(n) => `${n} sessions`} /> : <Empty loading={isLoading} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Top procedures (Pareto)</CardTitle></CardHeader>
          <CardContent>
            {clinical?.topProcedures?.length ? <ParetoChart data={clinical.topProcedures} valueFormatter={(n) => `${n}`} /> : <Empty loading={isLoading} />}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Doctor Performance</CardTitle>
          <span className="text-xs text-muted-foreground">Click a row for full 360 view</span>
        </CardHeader>
        <CardContent>
          {clinical?.doctors?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 px-2">Doctor</th>
                    <th className="py-2 px-2 text-right">Sessions</th>
                    <th className="py-2 px-2 text-right">Completed</th>
                    <th className="py-2 px-2 text-right">Completion %</th>
                    <th className="py-2 px-2">Top Procedure</th>
                  </tr>
                </thead>
                <tbody>
                  {clinical.doctors.map((d: any) => (
                    <tr
                      key={d.id}
                      className="border-b last:border-0 hover:bg-muted/40 cursor-pointer"
                      onClick={() => window.location.assign(`/clinic-admin/doctors?focus=${d.id}`)}
                    >
                      <td className="py-2 px-2 font-medium">{d.name}</td>
                      <td className="py-2 px-2 text-right">{fmtNum(d.total)}</td>
                      <td className="py-2 px-2 text-right">{fmtNum(d.completed)}</td>
                      <td className={`py-2 px-2 text-right font-medium ${d.completionRate >= 80 ? 'text-scoring-good' : d.completionRate >= 60 ? 'text-scoring-average' : 'text-scoring-poor'}`}>
                        {d.completionRate.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-muted-foreground">{d.topProcedure}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No doctor activity in this period.</div>
          )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Medico-legal hygiene</CardTitle></CardHeader>
        <CardContent className="text-sm grid grid-cols-1 md:grid-cols-3 gap-4">
          <Tile title="Before/After capture" body="Tracks photo-doc compliance per session. Target 100% for laser, injectables and energy-based procedures." value={clinical?.photoCompliance === null ? '—' : `${clinical?.photoCompliance}%`} />
          <Tile title="Digital consent" body="Share of consents signed digitally vs initiated. Target ≥ 95% to keep audit risk low." value={clinical?.consentCompliance === null ? '—' : `${clinical?.consentCompliance}%`} />
          <Tile title="Session completion" body="Completed vs scheduled procedure sessions. Below 80% suggests scheduling or chair-side bottlenecks." value={`${(clinical?.completionRate || 0).toFixed(1)}%`} />
        </CardContent>
      </Card>
    </div>
  );
}

const Empty: React.FC<{ loading?: boolean }> = ({ loading }) => (
  <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">{loading ? 'Loading…' : 'No data for this period.'}</div>
);

const Tile: React.FC<{ title: string; body: string; value: string }> = ({ title, body, value }) => (
  <div className="rounded-lg border p-3">
    <div className="flex items-center justify-between mb-1">
      <span className="text-sm font-medium">{title}</span>
      <span className="text-lg font-semibold">{value}</span>
    </div>
    <p className="text-xs text-muted-foreground leading-relaxed">{body}</p>
  </div>
);
