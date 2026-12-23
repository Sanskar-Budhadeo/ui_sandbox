import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { startOfMonth, format, subMonths, parseISO, differenceInDays } from 'date-fns';
import {
  readReportsSamplePreview,
  REPORTS_SAMPLE_PREVIEW_EVENT,
} from '@/clinic-admin/components/reports/ModernReportsHubView';

export type EconRange = '3m' | '6m' | '12m' | '24m';

const monthsFor = (r: EconRange) => ({ '3m': 3, '6m': 6, '12m': 12, '24m': 24 }[r]);

export const usePatientEconomics = (clinicId?: string, branchId?: string, range: EconRange = '12m') => {
  const [samplePreview, setSamplePreview] = useState(readReportsSamplePreview);
  useEffect(() => {
    const onSync = () => setSamplePreview(readReportsSamplePreview());
    window.addEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
    return () => window.removeEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
  }, []);

  return useQuery({
    queryKey: ['patient-economics', clinicId, branchId, range, samplePreview],
    enabled: !!clinicId || samplePreview,
    queryFn: async () => {
      if (samplePreview) {
        return {
          totalPatients: 486,
          totalRevenue: 4285000,
          ltv: 8816,
          avgVisits: 3.4,
          repeatPatients: 312,
          repeatRate: 64.2,
          segments: [
            { name: 'Champions', count: 94, revenue: 1680000 },
            { name: 'Loyal', count: 142, revenue: 1340000 },
            { name: 'Recent', count: 118, revenue: 720000 },
            { name: 'At Risk', count: 84, revenue: 395000 },
            { name: 'Dormant', count: 48, revenue: 150000 },
          ],
          segmentMembers: {
            Champions: [{ id: 's1', name: 'Ananya Sharma', monetary: 68500, frequency: 8 }],
            Loyal: [{ id: 's2', name: 'Rohan Mehta', monetary: 42000, frequency: 5 }],
            Recent: [{ id: 's3', name: 'Priya Nair', monetary: 18500, frequency: 2 }],
            'At Risk': [{ id: 's4', name: 'Vikram Kapoor', monetary: 24000, frequency: 3 }],
            Dormant: [{ id: 's5', name: 'Neha Joshi', monetary: 11200, frequency: 1 }],
          },
          cohortRows: [
            { cohort: '2026-07', size: 62, values: [0.68, 0.54, 0.45, 0.38, 0.32] },
            { cohort: '2026-08', size: 74, values: [0.71, 0.58, 0.49, 0.41, null] },
            { cohort: '2026-09', size: 81, values: [0.74, 0.61, 0.52, null, null] },
            { cohort: '2026-10', size: 89, values: [0.76, 0.63, null, null, null] },
            { cohort: '2026-11', size: 95, values: [0.79, null, null, null, null] },
          ],
          cohortPeriods: ['M+1', 'M+2', 'M+3', 'M+4', 'M+5'],
          trend: [
            { month: '2026-08', total: 148, newPatients: 52, returning: 96, revenue: 680000 },
            { month: '2026-09', total: 164, newPatients: 58, returning: 106, revenue: 745000 },
            { month: '2026-10', total: 182, newPatients: 64, returning: 118, revenue: 890000 },
            { month: '2026-11', total: 196, newPatients: 69, returning: 127, revenue: 960000 },
            { month: '2026-12', total: 218, newPatients: 74, returning: 144, revenue: 1010000 },
          ],
          top: [
            { id: 's1', name: 'Ananya Sharma', revenue: 68500, visits: 8 },
            { id: 's2', name: 'Rohan Mehta', revenue: 42000, visits: 5 },
            { id: 's6', name: 'Kavya Iyer', revenue: 39400, visits: 6 },
            { id: 's7', name: 'Siddharth Rao', revenue: 35800, visits: 4 },
            { id: 's4', name: 'Vikram Kapoor', revenue: 24000, visits: 3 },
          ],
        };
      }
      const months = monthsFor(range);
      const from = startOfMonth(subMonths(new Date(), months - 1));
      const fromISO = format(from, 'yyyy-MM-dd');

      let q = supabase
        .from('invoices')
        .select('id, patient_id, invoice_date, total_amount, paid_amount, branch_id')
        .eq('clinic_id', clinicId!)
        .gte('invoice_date', fromISO)
        .not('payment_status', 'in', '(cancelled,void)')
        .order('id');
      if (branchId) q = q.eq('branch_id', branchId);

      // Page through every bill so totals are never cut at the 1,000-row limit.
      const { data: inv, error: invErr } = await fetchAllRows(q);
      if (invErr) throw invErr;
      const rows = inv || [];

      // Per-patient aggregates
      const perPatient = new Map<string, { revenue: number; visits: number; first: string; last: string }>();
      for (const r of rows as any[]) {
        if (!r.patient_id) continue;
        const e = perPatient.get(r.patient_id) || { revenue: 0, visits: 0, first: r.invoice_date, last: r.invoice_date };
        e.revenue += Number(r.total_amount || 0);
        e.visits += 1;
        if (r.invoice_date < e.first) e.first = r.invoice_date;
        if (r.invoice_date > e.last) e.last = r.invoice_date;
        perPatient.set(r.patient_id, e);
      }
      const patients = Array.from(perPatient.values());
      const totalPatients = patients.length;
      const totalRevenue = patients.reduce((s, p) => s + p.revenue, 0);
      const ltv = totalPatients ? totalRevenue / totalPatients : 0;
      const avgVisits = totalPatients ? patients.reduce((s, p) => s + p.visits, 0) / totalPatients : 0;
      const repeatPatients = patients.filter((p) => p.visits > 1).length;
      const repeatRate = totalPatients ? (repeatPatients / totalPatients) * 100 : 0;

      // RFM-lite — recency in days, frequency = visits, monetary = revenue
      const today = new Date();
      const rfm = Array.from(perPatient.entries()).map(([id, p]) => ({
        id,
        recencyDays: differenceInDays(today, parseISO(p.last)),
        frequency: p.visits,
        monetary: p.revenue,
        lastVisit: p.last,
        firstVisit: p.first,
      }));
      const segMatchers = {
        champions: (r: typeof rfm[number]) => r.recencyDays <= 60 && r.frequency >= 3 && r.monetary >= ltv,
        loyal: (r: typeof rfm[number]) => r.recencyDays <= 90 && r.frequency >= 2 && r.monetary < ltv * 2,
        atRisk: (r: typeof rfm[number]) => r.recencyDays > 90 && r.recencyDays <= 180 && r.frequency >= 2,
        lost: (r: typeof rfm[number]) => r.recencyDays > 180,
        newOnce: (r: typeof rfm[number]) => r.frequency === 1 && r.recencyDays <= 60,
      };
      const segmentMembers: Record<string, typeof rfm> = {
        champions: rfm.filter(segMatchers.champions).sort((a, b) => b.monetary - a.monetary),
        loyal: rfm.filter(segMatchers.loyal).sort((a, b) => b.monetary - a.monetary),
        atRisk: rfm.filter(segMatchers.atRisk).sort((a, b) => a.recencyDays - b.recencyDays),
        lost: rfm.filter(segMatchers.lost).sort((a, b) => b.monetary - a.monetary),
        newOnce: rfm.filter(segMatchers.newOnce).sort((a, b) => a.recencyDays - b.recencyDays),
      };
      const segments = {
        champions: segmentMembers.champions.length,
        loyal: segmentMembers.loyal.length,
        atRisk: segmentMembers.atRisk.length,
        lost: segmentMembers.lost.length,
        newOnce: segmentMembers.newOnce.length,
      };

      // Cohort retention — group by month of first visit, % returning each subsequent month
      const cohortMap = new Map<string, { ids: Set<string>; returns: Map<number, Set<string>> }>();
      for (const [id, p] of perPatient.entries()) {
        const cohort = format(parseISO(p.first), 'yyyy-MM');
        const c = cohortMap.get(cohort) || { ids: new Set(), returns: new Map() };
        c.ids.add(id);
        cohortMap.set(cohort, c);
      }
      // For each invoice, compute month-offset from patient's first month
      for (const r of rows as any[]) {
        if (!r.patient_id) continue;
        const first = perPatient.get(r.patient_id)!.first;
        const cohort = format(parseISO(first), 'yyyy-MM');
        const visitMonth = format(parseISO(r.invoice_date), 'yyyy-MM');
        const offset =
          (parseInt(visitMonth.slice(0, 4)) - parseInt(cohort.slice(0, 4))) * 12 +
          (parseInt(visitMonth.slice(5, 7)) - parseInt(cohort.slice(5, 7)));
        if (offset <= 0) continue;
        const c = cohortMap.get(cohort)!;
        const s = c.returns.get(offset) || new Set();
        s.add(r.patient_id);
        c.returns.set(offset, s);
      }
      const maxOffset = Math.min(months - 1, 11);
      const cohortRows = Array.from(cohortMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([cohort, c]) => ({
          cohort,
          size: c.ids.size,
          values: Array.from({ length: maxOffset }, (_, i) => {
            const ret = c.returns.get(i + 1);
            return ret ? ret.size / c.ids.size : null;
          }),
        }));

      // New vs returning trend per month
      const monthly = new Map<string, { newP: Set<string>; ret: Set<string>; revenue: number }>();
      const seen = new Set<string>();
      const sortedInv = [...(rows as any[])].sort((a, b) => a.invoice_date.localeCompare(b.invoice_date));
      for (const r of sortedInv) {
        if (!r.patient_id) continue;
        const m = format(parseISO(r.invoice_date), 'yyyy-MM');
        const e = monthly.get(m) || { newP: new Set(), ret: new Set(), revenue: 0 };
        if (!seen.has(r.patient_id)) { e.newP.add(r.patient_id); seen.add(r.patient_id); }
        else e.ret.add(r.patient_id);
        e.revenue += Number(r.total_amount || 0);
        monthly.set(m, e);
      }
      const trend = Array.from(monthly.entries()).sort().map(([m, v]) => ({
        month: m,
        new: v.newP.size,
        returning: v.ret.size,
        revenue: v.revenue,
      }));

      // Top patients by spend
      const top = Array.from(perPatient.entries())
        .map(([id, p]) => ({ id, name: '' as string, revenue: p.revenue, visits: p.visits }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      // Patient names for the lists (never show internal IDs).
      const nameIds = Array.from(new Set([...top.map((t) => t.id), ...Object.values(segmentMembers).flat().map((m) => m.id)].filter(Boolean)));
      const { data: profs } = nameIds.length
        ? await fetchAllRowsIn((ids) => supabase.from('profiles').select('id, full_name').in('id', ids).order('id'), nameIds)
        : { data: [] as any[] };
      const nameOf = new Map((profs || []).map((p: any) => [p.id, p.full_name || 'Patient']));
      top.forEach((t: any) => { t.name = nameOf.get(t.id) || 'Patient'; });
      Object.values(segmentMembers).forEach((list) => list.forEach((m: any) => { m.name = nameOf.get(m.id) || 'Patient'; }));

      return {
        totalPatients,
        totalRevenue,
        ltv,
        avgVisits,
        repeatPatients,
        repeatRate,
        segments,
        segmentMembers,
        cohortRows,
        cohortPeriods: Array.from({ length: maxOffset }, (_, i) => `M+${i + 1}`),
        trend,
        top,
      };
    },
  });
};
