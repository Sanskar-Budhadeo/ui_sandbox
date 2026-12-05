import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export function useDisabledMasters(masterTable: string) {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: disabledIds = new Set<string>(), isLoading } = useQuery({
    queryKey: ['clinic-disabled-masters', clinic?.id, masterTable],
    queryFn: async () => {
      if (!clinic?.id) return new Set<string>();
      const { data, error } = await supabase
        .from('clinic_disabled_masters' as any)
        .select('master_id')
        .eq('clinic_id', clinic.id)
        .eq('master_table', masterTable);
      if (error) throw error;
      return new Set((data || []).map((d: any) => d.master_id));
    },
    enabled: !!clinic?.id,
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ masterId, disable }: { masterId: string; disable: boolean }) => {
      if (!clinic?.id) throw new Error('No clinic');
      if (disable) {
        const { error } = await supabase
          .from('clinic_disabled_masters' as any)
          .insert({
            clinic_id: clinic.id,
            master_table: masterTable,
            master_id: masterId,
            disabled_by: user?.id,
          } as any);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('clinic_disabled_masters' as any)
          .delete()
          .eq('clinic_id', clinic.id)
          .eq('master_table', masterTable)
          .eq('master_id', masterId);
        if (error) throw error;
      }
    },
    onSuccess: (_, { disable }) => {
      toast.success(disable ? 'Global master hidden for this clinic' : 'Global master restored');
      queryClient.invalidateQueries({ queryKey: ['clinic-disabled-masters', clinic?.id, masterTable] });
    },
    onError: (e: any) => toast.error(e.message || 'Failed to update'),
  });

  const isDisabled = (masterId: string) => disabledIds.has(masterId);
  const toggle = (masterId: string) => toggleMutation.mutate({ masterId, disable: !isDisabled(masterId) });

  return { disabledIds, isDisabled, toggle, isLoading, isToggling: toggleMutation.isPending };
}
