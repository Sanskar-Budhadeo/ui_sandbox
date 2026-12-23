import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfMonth, subMonths, format, differenceInDays, subDays } from 'date-fns';
import {
  readReportsSamplePreview,
  REPORTS_SAMPLE_PREVIEW_EVENT,
} from '@/clinic-admin/components/reports/ModernReportsHubView';

export type ExecRange = 'mtd' | '30d' | '90d' | 'qtd' | 'ytd';

const rangeBounds = (range: ExecRange) => {
  const now = new Date();
  let from: Date;
  switch (range) {
    case 'mtd': from = startOfMonth(now); break;
    case '30d': from = subDays(now, 30); break;
    case '90d': from = subDays(now, 90); break;
    case 'qtd': {
      const q = Math.floor(now.getMonth() / 3) * 3;
      from = new Date(now.getFullYear(), q, 1);
      break;
    }
    case 'ytd': from = new Date(now.getFullYear(), 0, 1); break;
  }
  const prevFrom = subDays(from, differenceInDays(now, from) + 1);
  const prevTo = subDays(from, 1);
  return { from, to: now, prevFrom, prevTo };
};

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

export const useExecutiveData = (clinicId?: string, branchId?: string, range: ExecRange = 'mtd') => {
  const [samplePreview, setSamplePreview] = useState<boolean>(readReportsSamplePreview);

  useEffect(() => {
    const onSync = () => setSamplePreview(readReportsSamplePreview());
    window.addEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
    return () => window.removeEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
  }, []);

  return useQuery({
    queryKey: ['exec-data', clinicId, branchId, range, samplePreview],
    enabled: !!clinicId || samplePreview,
    queryFn: async () => {
      const { from, to, prevFrom, prevTo } = rangeBounds(range);
      if (samplePreview) {
        return {
          range,
          from,
          to,
          prevFrom,
          prevTo,
          revenue: 1842000,
          revenueDelta: 14.2,
          collected: 1610000,
          outstanding: 232000,
          discounts: 64500,
          tax: 280983,
          appointments: 342,
          appointmentsDelta: 9.8,
          completed: 308,
          noShow: 18,
          cancelled: 16,
          noShowRate: 5.3,
          patients: 218,
          patientsDelta: 6.4,
          avgTicket: 5980,
          revByBranch: [
            { name: 'Flagship Branch', value: 745000 },
            { name: 'Bandra West', value: 512000 },
            { name: 'Indiranagar', value: 368000 },
            { name: 'Jubilee Hills', value: 217000 },
          ],
          spark: [42000, 58000, 51000, 69000, 74000, 63000, 82000, 91000, 88000, 104000],
        };
      }

      const invQ = (a: Date, b: Date) => {
        let q = supabase
          .from('invoices')
          .select('id, total_amount, paid_amount, balance_amount, payment_status, invoice_date, branch_id, discount_amount, tax_amount, subtotal')
          .eq('clinic_id', clinicId!)
          .gte('invoice_date', iso(a))
          .lte('invoice_date', iso(b))
          .not('payment_status', 'in', '(cancelled,refunded,void)');
        if (branchId) q = q.eq('branch_id', branchId);
        return q;
      };
      const apptQ = (a: Date, b: Date) => {
        let q = supabase
          .from('appointments')
          .select('id, patient_id, appointment_date, status, branch_id, doctor_id')
          .eq('clinic_id', clinicId!)
          .gte('appointment_date', iso(a))
          .lte('appointment_date', iso(b));
        if (branchId) q = q.eq('branch_id', branchId);
        return q;
      };

      const [{ data: inv }, { data: prevInv }, { data: appts }, { data: prevAppts }, branches] = await Promise.all([
        invQ(from, to),
        invQ(prevFrom, prevTo),
        apptQ(from, to),
        apptQ(prevFrom, prevTo),
        supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinicId!),
      ]);

      const sum = (rows: any[] | null, key: string) => (rows || []).reduce((s, r) => s + Number(r[key] || 0), 0);
      const revenue = sum(inv, 'total_amount');
      const prevRevenue = sum(prevInv, 'total_amount');
      const collected = sum(inv, 'paid_amount');
      const outstanding = sum(inv, 'balance_amount');
      const discounts = sum(inv, 'discount_amount');
      const tax = sum(inv, 'tax_amount');

      const completed = (appts || []).filter((a: any) => ['completed', 'in_progress', 'checked_in'].includes(a.status)).length;
      const noShow = (appts || []).filter((a: any) => a.status === 'no_show').length;
      const cancelled = (appts || []).filter((a: any) => a.status === 'cancelled').length;
      const total = (appts || []).length;
      const prevTotal = (prevAppts || []).length;

      const patients = new Set((appts || []).map((a: any) => a.patient_id)).size;
      const prevPatients = new Set((prevAppts || []).map((a: any) => a.patient_id)).size;

      // revenue by branch
      const branchMap = new Map((branches.data || []).map((b: any) => [b.id, b.branch_name]));
      const revByBranch = new Map<string, number>();
      (inv || []).forEach((r: any) => {
        const name = branchMap.get(r.branch_id) || 'Unassigned';
        revByBranch.set(name, (revByBranch.get(name) || 0) + Number(r.total_amount || 0));
      });

      // daily revenue spark
      const days = new Map<string, number>();
      (inv || []).forEach((r: any) => {
        const k = r.invoice_date;
        days.set(k, (days.get(k) || 0) + Number(r.total_amount || 0));
      });
      const spark = Array.from(days.entries()).sort().map(([, v]) => v);

      const pct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : 0);

      return {
        range,
        from, to, prevFrom, prevTo,
        revenue,
        revenueDelta: pct(revenue, prevRevenue),
        collected,
        outstanding,
        discounts,
        tax,
        appointments: total,
        appointmentsDelta: pct(total, prevTotal),
        completed,
        noShow,
        cancelled,
        noShowRate: total ? (noShow / total) * 100 : 0,
        patients,
        patientsDelta: pct(patients, prevPatients),
        avgTicket: completed ? revenue / completed : 0,
        revByBranch: Array.from(revByBranch.entries()).map(([name, value]) => ({ name, value })),
        spark,
      };
    },
  });
};
