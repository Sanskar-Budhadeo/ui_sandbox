import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, startOfMonth } from 'date-fns';
import { toast } from 'sonner';

export type BudgetRow = {
  id: string;
  metric_key: string;
  period_month: string;
  budget_amount: number;
  branch_id: string | null;
  notes: string | null;
};

export const useExecutiveBudgets = (clinicId?: string, branchId?: string | null, monthDate?: Date) => {
  const month = format(startOfMonth(monthDate || new Date()), 'yyyy-MM-dd');
  return useQuery({
    queryKey: ['executive-budgets', clinicId, branchId, month],
    enabled: !!clinicId,
    queryFn: async () => {
      let q = supabase
        .from('executive_budgets')
        .select('*')
        .eq('clinic_id', clinicId!)
        .eq('period_month', month);
      if (branchId) q = q.eq('branch_id', branchId);
      else q = q.is('branch_id', null);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as BudgetRow[];
    },
  });
};

/** Helper: index by metric_key. */
export const indexBudgets = (rows?: BudgetRow[]) => {
  const map = new Map<string, number>();
  (rows || []).forEach((r) => map.set(r.metric_key, Number(r.budget_amount || 0)));
  return map;
};

export const useUpsertBudget = (clinicId?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      metric_key: string;
      period_month: string;
      budget_amount: number;
      branch_id?: string | null;
      notes?: string | null;
    }) => {
      if (!clinicId) throw new Error('Missing clinic');
      const { data: userRes } = await supabase.auth.getUser();
      const { error } = await supabase.from('executive_budgets').upsert(
        {
          clinic_id: clinicId,
          branch_id: payload.branch_id ?? null,
          metric_key: payload.metric_key,
          period_month: payload.period_month,
          budget_amount: payload.budget_amount,
          notes: payload.notes ?? null,
          created_by: userRes.user?.id ?? null,
        },
        { onConflict: 'clinic_id,branch_id,metric_key,period_month' },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['executive-budgets'] });
      toast.success('Budget saved');
    },
    onError: (e: any) => toast.error(e.message || 'Failed to save budget'),
  });
};
