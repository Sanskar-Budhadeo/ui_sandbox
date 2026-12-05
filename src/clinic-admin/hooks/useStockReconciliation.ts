import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { insertStockTransactionSafe } from '@/components/inventory/core/insertStockTransactionSafe';
import { toast } from 'sonner';

export type ReconciliationStatus = 'open' | 'resolved' | 'auto_healed' | 'ignored';

export interface ReconciliationAlert {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  inventory_item_id: string;
  stored_stock: number;
  computed_stock: number;
  variance: number;
  transaction_count: number;
  last_transaction_at: string | null;
  status: ReconciliationStatus;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_notes: string | null;
  detected_at: string;
  created_at: string;
  updated_at: string;
  inventory_items?: {
    item_name: string;
    unit_of_measure: string | null;
  } | null;
  clinic_branches?: {
    branch_name: string;
  } | null;
}

export interface ReconciliationSummary {
  items_checked: number;
  drift_count: number;
  opened: number;
  refreshed: number;
  auto_resolved: number;
  ran_at: string;
}

const ALERTS_KEY = ['stock-reconciliation-alerts'];

export function useStockReconciliation(status: ReconciliationStatus = 'open') {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { selectedBranchId } = useBranchFilter();
  const queryClient = useQueryClient();

  const alertsQuery = useQuery({
    queryKey: [...ALERTS_KEY, clinic?.id, selectedBranchId, status],
    queryFn: async (): Promise<ReconciliationAlert[]> => {
      if (!clinic?.id) return [];
      // No FK exists from alerts.branch_id to clinic_branches, so an embedded
      // join fails the whole query; branch names are resolved separately.
      let q = supabase
        .from('stock_reconciliation_alerts')
        .select(`*, inventory_items:inventory_item_id ( item_name, unit_of_measure )`)
        .eq('clinic_id', clinic.id)
        .eq('status', status)
        .order('detected_at', { ascending: false });
      if (selectedBranchId) q = q.eq('branch_id', selectedBranchId);
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []) as any[];
      const branchIds = [...new Set(rows.map((r) => r.branch_id).filter(Boolean))];
      let names = new Map<string, string>();
      if (branchIds.length) {
        const { data: br } = await supabase
          .from('clinic_branches')
          .select('id, branch_name')
          .in('id', branchIds);
        names = new Map((br ?? []).map((b: any) => [b.id, b.branch_name]));
      }
      return rows.map((r) => ({
        ...r,
        clinic_branches: r.branch_id && names.has(r.branch_id) ? { branch_name: names.get(r.branch_id)! } : null,
      })) as ReconciliationAlert[];
    },
    enabled: !!clinic?.id,
  });

  const lastReconciledAt = (() => {
    const rows = alertsQuery.data ?? [];
    if (!rows.length) return null;
    const max = rows.reduce((acc, r) => {
      const t = new Date(r.detected_at).getTime();
      return t > acc ? t : acc;
    }, 0);
    return max ? new Date(max).toISOString() : null;
  })();

  const runNowMutation = useMutation({
    mutationFn: async (): Promise<ReconciliationSummary> => {
      const { data, error } = await supabase.functions.invoke(
        'reconcile-inventory-stock',
        { body: { source: 'manual' } }
      );
      if (error) throw error;
      if (!data?.success) {
        throw new Error(data?.error || 'Reconciliation failed');
      }
      return data.summary as ReconciliationSummary;
    },
    onSuccess: (summary) => {
      toast.success('Reconciliation complete', {
        description: `Checked ${summary.items_checked} items · ${summary.drift_count} drift · ${summary.auto_resolved} auto-resolved`,
      });
      queryClient.invalidateQueries({ queryKey: ALERTS_KEY });
    },
    onError: (err: Error) => {
      toast.error('Reconciliation failed', { description: err.message });
    },
  });

  const autoHealMutation = useMutation({
    mutationFn: async (alert: ReconciliationAlert) => {
      if (!clinic?.id) throw new Error('No clinic');
      const delta = Number(alert.computed_stock) - Number(alert.stored_stock);
      if (delta === 0) {
        throw new Error('No drift to heal');
      }
      // Insert a reconciliation stock_transactions row; trigger applies the delta.
      const result = await insertStockTransactionSafe(
        {
          inventoryItemId: alert.inventory_item_id,
          quantity: delta,
          transactionType: 'reconciliation',
          clinicId: alert.clinic_id,
          branchId: alert.branch_id,
          performedBy: user?.id ?? null,
          notes: `Auto-heal: stored ${alert.stored_stock} → computed ${alert.computed_stock}`,
        },
        { silent: true }
      );
      if (!result.ok) {
        throw new Error(result.error || 'Stock adjustment failed');
      }
      const { error: updErr } = await supabase
        .from('stock_reconciliation_alerts')
        .update({
          status: 'auto_healed',
          resolved_at: new Date().toISOString(),
          resolved_by: user?.id ?? null,
          resolution_notes: `Auto-heal applied delta ${delta}`,
        })
        .eq('id', alert.id);
      if (updErr) throw updErr;
      return alert.id;
    },
    onSuccess: () => {
      toast.success('Item auto-healed');
      queryClient.invalidateQueries({ queryKey: ALERTS_KEY });
    },
    onError: (err: Error) => {
      toast.error('Auto-heal failed', { description: err.message });
    },
  });

  const ignoreMutation = useMutation({
    mutationFn: async ({ alertId, notes }: { alertId: string; notes: string }) => {
      const { error } = await supabase
        .from('stock_reconciliation_alerts')
        .update({
          status: 'ignored',
          resolved_at: new Date().toISOString(),
          resolved_by: user?.id ?? null,
          resolution_notes: notes,
        })
        .eq('id', alertId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Alert ignored');
      queryClient.invalidateQueries({ queryKey: ALERTS_KEY });
    },
    onError: (err: Error) => {
      toast.error('Failed to ignore alert', { description: err.message });
    },
  });

  return {
    alerts: alertsQuery.data ?? [],
    isLoading: alertsQuery.isLoading,
    isFetching: alertsQuery.isFetching,
    error: alertsQuery.error as Error | null,
    refetch: alertsQuery.refetch,
    lastReconciledAt,
    runNow: runNowMutation.mutate,
    isRunning: runNowMutation.isPending,
    runError: runNowMutation.error as Error | null,
    resetRunError: runNowMutation.reset,
    autoHeal: autoHealMutation.mutate,
    healingId: autoHealMutation.isPending ? (autoHealMutation.variables?.id ?? null) : null,
    ignore: ignoreMutation.mutate,
    ignoringId: ignoreMutation.isPending ? (ignoreMutation.variables?.alertId ?? null) : null,
  };
}
