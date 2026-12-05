/**
 * useExpenseHeads — single source of truth for the expense-head dropdowns.
 *
 * Every expense entry point (calendar Expense action, Petty Cash, Expense
 * Management) reads active heads through this hook, so switching a head off in
 * Settings → Expense Heads removes it everywhere immediately.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export interface ExpenseHead {
  id: string;
  category_name: string;
  category_code: string | null;
  clinic_id: string | null;
  is_active: boolean;
  is_standard: boolean;
}

interface Options {
  /** Include switched-off heads (admin screen only). */
  includeInactive?: boolean;
  clinicId?: string | null;
}

export const useExpenseHeads = ({ includeInactive = false, clinicId }: Options = {}) => {
  const { clinic } = useClinic();
  const effectiveClinicId = clinicId ?? clinic?.id ?? null;

  const query = useQuery({
    queryKey: ['expense-heads', effectiveClinicId, includeInactive],
    enabled: !!effectiveClinicId,
    staleTime: 60_000,
    queryFn: async () => {
      let q = supabase
        .from('expense_categories')
        .select('id, category_name, category_code, clinic_id, is_active, is_standard')
        .eq('clinic_id', effectiveClinicId!)
        .order('category_name');
      if (!includeInactive) q = q.eq('is_active', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as ExpenseHead[];
    },
  });

  return {
    heads: query.data ?? [],
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const EXPENSE_HEADS_QUERY_KEY = 'expense-heads';
