import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ProcedureType {
  id: string;
  type_name: string;
  type_code: string;
  analysis_category: string;
  description: string | null;
  icon_name: string | null;
  is_active: boolean;
  display_order: number;
}

export const useProcedureTypes = () => {
  return useQuery({
    queryKey: ['procedure-types'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_types')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return data as ProcedureType[];
    }
  });
};

export const useProcedureTypeByCode = (typeCode: string) => {
  return useQuery({
    queryKey: ['procedure-type', typeCode],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_types')
        .select('*')
        .eq('type_code', typeCode)
        .eq('is_active', true)
        .single();
      
      if (error) throw error;
      return data as ProcedureType;
    },
    enabled: !!typeCode
  });
};