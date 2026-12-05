import { supabase } from '@/integrations/supabase/client';

const PAGE_SIZE = 1000;
const PARALLEL = 4;

/** Fetch every scoped invoice (count first, then pages in parallel), not a dashboard-specific slice. */
export async function fetchAllInvoices(clinicId: string, branchId?: string | null, select = '*') {
  const base = (sel: string, opts?: any) => {
    let q: any = supabase.from('invoices').select(sel, opts).eq('clinic_id', clinicId);
    if (branchId) q = q.eq('branch_id', branchId);
    return q;
  };
  const { count, error: countError } = await base('id', { count: 'exact', head: true });
  if (countError) throw countError;
  const total = count ?? 0;
  const offsets: number[] = [];
  for (let o = 0; o < total; o += PAGE_SIZE) offsets.push(o);
  const pages: any[][] = new Array(offsets.length);
  for (let i = 0; i < offsets.length; i += PARALLEL) {
    await Promise.all(offsets.slice(i, i + PARALLEL).map(async (offset, j) => {
      const { data, error } = await base(select).order('created_at', { ascending: false })
        .order('id', { ascending: false }).range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      pages[i + j] = data || [];
    }));
  }
  const seen = new Set<string>();
  return pages.flat().filter((r: any) => (r?.id == null || seen.has(r.id) ? r?.id == null : (seen.add(r.id), true)));
}

/** Look up rows by id in chunks so large id lists never exceed URL limits. */
export async function selectByIds<T = any>(table: string, select: string, ids: string[], chunk = 150): Promise<T[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  const parts: string[][] = [];
  for (let i = 0; i < unique.length; i += chunk) parts.push(unique.slice(i, i + chunk));
  const results = await Promise.all(parts.map(async (part) => {
    const { data, error } = await (supabase.from(table as any) as any).select(select).in('id', part);
    if (error) throw error;
    return (data || []) as T[];
  }));
  return results.flat();
}
