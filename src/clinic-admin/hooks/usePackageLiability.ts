import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { differenceInDays, format, parseISO } from 'date-fns';
import {
  readReportsSamplePreview,
  REPORTS_SAMPLE_PREVIEW_EVENT,
} from '@/clinic-admin/components/reports/ModernReportsHubView';

export const usePackageLiability = (clinicId?: string, branchId?: string | null) => {
  const [samplePreview, setSamplePreview] = useState(readReportsSamplePreview);
  useEffect(() => {
    const onSync = () => setSamplePreview(readReportsSamplePreview());
    window.addEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
    return () => window.removeEventListener(REPORTS_SAMPLE_PREVIEW_EVENT, onSync);
  }, []);

  return useQuery({
    queryKey: ['package-liability', clinicId, branchId || 'all', samplePreview],
    enabled: !!clinicId || samplePreview,
    queryFn: async () => {
      if (samplePreview) {
        return {
          totalLiability: 485000,
          totalRecognized: 892000,
          totalSold: 1377000,
          activeCount: 38,
          expiredCount: 4,
          expiring30Count: 6,
          expiring30Liability: 92000,
          expiring60Liability: 158000,
          expiring90Liability: 245000,
          breakageRisk: 64000,
          categoryRows: [
            { category: 'Laser Hair Reduction', count: 16, liability: 215000 },
            { category: 'HydraFacial & Glow', count: 12, liability: 142000 },
            { category: 'PRP Hair Restoration', count: 10, liability: 128000 },
          ],
          atRisk: [
            {
              id: 'pkg-1',
              remaining: 3,
              used: 3,
              liability: 24000,
              daysToExpiry: 14,
              treatment_packages: { package_name: '6-Session LHR Full Body' },
            },
            {
              id: 'pkg-2',
              remaining: 2,
              used: 2,
              liability: 16000,
              daysToExpiry: 22,
              treatment_packages: { package_name: '4-Session PRP Growth' },
            },
          ],
          all: [],
        };
      }
      // If branch scoped, resolve invoice ids for the branch first
      let invoiceIdFilter: string[] | null = null;
      if (branchId) {
        const { data: invs } = await supabase
          .from('invoices')
          .select('id')
          .eq('clinic_id', clinicId!)
          .eq('branch_id', branchId);
        invoiceIdFilter = (invs || []).map((i: any) => i.id);
        if (invoiceIdFilter.length === 0) {
          return emptyResult();
        }
      }

      let q = supabase
        .from('patient_packages')
        .select(`
          id, patient_id, purchase_date, purchase_price, total_sessions, sessions_used,
          sessions_remaining, valid_from, valid_until, status, package_id, invoice_id,
          treatment_packages ( package_name, selling_price, package_category )
        `)
        .eq('clinic_id', clinicId!);

      if (invoiceIdFilter) q = q.in('invoice_id', invoiceIdFilter);

      const { data, error } = await q;
      if (error) throw error;
      const rows = (data || []) as any[];
      const today = new Date();

      const enriched = rows.map((r) => {
        const total = Number(r.total_sessions || 0) || 1;
        const remaining = Number(r.sessions_remaining ?? Math.max(total - (r.sessions_used || 0), 0));
        const used = Number(r.sessions_used || 0);
        const price = Number(r.purchase_price || 0);
        const unit = price / total;
        const liability = unit * remaining;
        const validUntil = r.valid_until ? parseISO(r.valid_until) : null;
        const daysToExpiry = validUntil ? differenceInDays(validUntil, today) : null;
        const elapsedDays = r.purchase_date ? Math.max(differenceInDays(today, parseISO(r.purchase_date)), 1) : 1;
        const burnRate = used / elapsedDays;
        const expectedBurn = total / Math.max(differenceInDays(validUntil || today, parseISO(r.purchase_date || r.valid_from || format(today, 'yyyy-MM-dd'))), 1);
        return { ...r, remaining, used, unit, liability, daysToExpiry, burnRate, expectedBurn };
      });

      const active = enriched.filter((r) => r.status === 'active' && r.remaining > 0);
      const totalLiability = active.reduce((s, r) => s + r.liability, 0);
      const totalRecognized = enriched.reduce((s, r) => s + r.unit * r.used, 0);
      const totalSold = enriched.reduce((s, r) => s + Number(r.purchase_price || 0), 0);

      const expiring30 = active.filter((r) => r.daysToExpiry !== null && r.daysToExpiry >= 0 && r.daysToExpiry <= 30);
      const expiring60 = active.filter((r) => r.daysToExpiry !== null && r.daysToExpiry > 30 && r.daysToExpiry <= 60);
      const expiring90 = active.filter((r) => r.daysToExpiry !== null && r.daysToExpiry > 60 && r.daysToExpiry <= 90);
      const expired = enriched.filter((r) => r.daysToExpiry !== null && r.daysToExpiry < 0 && r.remaining > 0);
      const breakageRisk = expired.reduce((s, r) => s + r.liability, 0) + expiring30.reduce((s, r) => s + r.liability, 0);

      const byCategory = new Map<string, { liability: number; count: number; sold: number }>();
      for (const r of enriched) {
        const cat = r.treatment_packages?.package_category || 'Uncategorized';
        const e = byCategory.get(cat) || { liability: 0, count: 0, sold: 0 };
        e.liability += r.liability;
        e.sold += Number(r.purchase_price || 0);
        e.count += 1;
        byCategory.set(cat, e);
      }
      const categoryRows = Array.from(byCategory.entries()).map(([name, v]) => ({ name, ...v }));

      const atRisk = [...active]
        .filter((r) => r.daysToExpiry !== null && r.daysToExpiry <= 60)
        .sort((a, b) => b.liability - a.liability)
        .slice(0, 10);

      return {
        totalLiability,
        totalRecognized,
        totalSold,
        activeCount: active.length,
        expiredCount: expired.length,
        expiring30Count: expiring30.length,
        expiring30Liability: expiring30.reduce((s, r) => s + r.liability, 0),
        expiring60Liability: expiring60.reduce((s, r) => s + r.liability, 0),
        expiring90Liability: expiring90.reduce((s, r) => s + r.liability, 0),
        breakageRisk,
        categoryRows,
        atRisk,
        all: enriched,
      };
    },
  });
};

function emptyResult() {
  return {
    totalLiability: 0,
    totalRecognized: 0,
    totalSold: 0,
    activeCount: 0,
    expiredCount: 0,
    expiring30Count: 0,
    expiring30Liability: 0,
    expiring60Liability: 0,
    expiring90Liability: 0,
    breakageRisk: 0,
    categoryRows: [] as any[],
    atRisk: [] as any[],
    all: [] as any[],
  };
}
