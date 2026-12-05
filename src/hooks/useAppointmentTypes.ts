import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface AppointmentType {
  id: string;
  clinic_id: string | null;
  type_code: string;
  type_name: string;
  description: string | null;
  default_duration_minutes: number;
  color_bg: string;
  color_text: string;
  icon_name: string | null;
  display_order: number;
  is_active: boolean;
}

export const useAppointmentTypes = (clinicId?: string) => {
  const { data: types = [], isLoading, error } = useQuery({
    queryKey: ['appointment-types', clinicId],
    queryFn: async () => {
      // Fetch global types (clinic_id = null) and clinic-specific types
      let query = supabase
        .from('appointment_types')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      if (clinicId) {
        query = query.or(`clinic_id.is.null,clinic_id.eq.${clinicId}`);
      } else {
        query = query.is('clinic_id', null);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AppointmentType[];
    },
  });

  // Get type codes for schema validation
  const typeCodes = types.map(t => t.type_code);

  // Get type labels map
  const typeLabels: Record<string, string> = types.reduce((acc, t) => {
    acc[t.type_code] = t.type_name;
    return acc;
  }, {} as Record<string, string>);

  // Get default duration for a type
  const getDefaultDuration = (typeCode: string): number => {
    const type = types.find(t => t.type_code === typeCode);
    return type?.default_duration_minutes ?? 30;
  };

  return {
    types,
    typeCodes,
    typeLabels,
    getDefaultDuration,
    isLoading,
    error,
  };
};
