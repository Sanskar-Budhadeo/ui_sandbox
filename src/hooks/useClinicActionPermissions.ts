import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/** UI mirrors server-validated actions; never infer privileges from portal or metadata. */
export function useClinicActionPermissions(clinicId?: string | null) {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['clinic-action-permissions', clinicId, user?.id],
    enabled: !!clinicId && !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('get_clinic_action_permissions', { _clinic_id: clinicId });
      if (error) throw error;
      return data as Record<string, boolean>;
    },
    staleTime: 15000,
    refetchOnWindowFocus: true,
  });
  return {
    loading: isLoading,
    canViewBilling: data?.billing_view === true,
    canCreateInvoice: data?.billing_create === true,
    canEditInvoice: data?.billing_edit === true,
    canDeleteInvoice: data?.billing_delete === true,
    canRecordExpense: data?.expense_create === true,
  };
}