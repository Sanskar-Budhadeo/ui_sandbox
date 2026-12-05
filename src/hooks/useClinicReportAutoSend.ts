import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ReportAutoSendState {
  clinic_id: string;
  branch_id: string | null;
  clinic_default: boolean;
  branch_override: boolean | null;
  effective_enabled: boolean;
  is_overridden: boolean;
}

/**
 * Pure helper to resolve effective auto-send status from settings objects.
 * Preserves existing clinic behavior: defaults to true if unconfigured.
 */
export function resolveReportAutoSendStatus(
  clinicSettings?: Record<string, any> | null,
  branchSettings?: Record<string, any> | null
): boolean {
  if (branchSettings && branchSettings.auto_send_reports !== undefined && branchSettings.auto_send_reports !== null) {
    return branchSettings.auto_send_reports === true;
  }
  if (clinicSettings && clinicSettings.auto_send_reports !== undefined && clinicSettings.auto_send_reports !== null) {
    return clinicSettings.auto_send_reports !== false;
  }
  return true;
}

export function useClinicReportAutoSend(clinicId?: string, branchId?: string | null) {
  const queryClient = useQueryClient();
  const queryKey = ['clinic-report-auto-send', clinicId, branchId || 'clinic-default'];

  const { data, isLoading, error, refetch } = useQuery<ReportAutoSendState>({
    queryKey,
    enabled: !!clinicId,
    queryFn: async () => {
      const { data: response, error: rpcError } = await supabase.rpc(
        'get_clinic_report_auto_send' as any,
        {
          p_clinic_id: clinicId,
          p_branch_id: branchId || null,
        }
      );

      if (rpcError) throw rpcError;
      return (
        (response as unknown as ReportAutoSendState) || {
          clinic_id: clinicId!,
          branch_id: branchId || null,
          clinic_default: true,
          branch_override: null,
          effective_enabled: true,
          is_overridden: false,
        }
      );
    },
  });

  const mutation = useMutation({
    mutationFn: async (enabled: boolean | null) => {
      if (!clinicId) throw new Error('Clinic ID is required');

      const { data: response, error: rpcError } = await supabase.rpc(
        'set_clinic_report_auto_send' as any,
        {
          p_clinic_id: clinicId,
          p_enabled: enabled,
          p_branch_id: branchId || null,
        }
      );

      if (rpcError) throw rpcError;
      return response;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-report-auto-send', clinicId] });
      queryClient.invalidateQueries({ queryKey: ['clinic', clinicId] });
      if (variables === null) {
        toast.success('Branch override cleared. Reverted to clinic default.');
      } else {
        toast.success(
          variables
            ? 'Auto-send reports enabled: patients receive reports automatically.'
            : 'Auto-send reports disabled: reports held for doctor review in EMR.'
        );
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update auto-send reports configuration');
    },
  });

  return {
    state: data || null,
    isLoading,
    error,
    refetch,
    setAutoSend: mutation.mutateAsync,
    isUpdating: mutation.isPending,
  };
}
