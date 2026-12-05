import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export interface LookupValue {
  id: string;
  clinic_id: string;
  lookup_type: string;
  value_code: string;
  value_label: string;
  metadata: Record<string, any>;
  display_order: number;
  is_active: boolean;
}

/**
 * Fetch lookup values by type for the current clinic.
 * Returns { data, isLoading, error } from react-query.
 * 
 * Usage:
 *   const { data: leaveTypes = [] } = useLookupValues('leave_type');
 *   leaveTypes.map(t => t.value_code / t.value_label)
 */
export function useLookupValues(lookupType: string) {
  const { clinic } = useClinic();
  return useQuery({
    queryKey: ['lookup-values', clinic?.id, lookupType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lookup_values' as any)
        .select('*')
        .eq('clinic_id', clinic!.id)
        .eq('lookup_type', lookupType)
        .eq('is_active', true)
        .order('display_order');
      if (error) throw error;
      return (data || []) as unknown as LookupValue[];
    },
    enabled: !!clinic?.id,
    staleTime: 10 * 60 * 1000, // 10 min cache
  });
}

/**
 * Helper to get label from lookup values array by code.
 */
export function getLookupLabel(values: LookupValue[], code: string): string {
  return values.find(v => v.value_code === code)?.value_label || code;
}

/**
 * Helper to get metadata from lookup values array by code.
 */
export function getLookupMeta(values: LookupValue[], code: string): Record<string, any> {
  return values.find(v => v.value_code === code)?.metadata || {};
}
