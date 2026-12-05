import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface DrugForm {
  id: string;
  form_code: string;
  form_name: string;
  is_active: boolean;
  display_order: number;
}

interface DrugScheduleType {
  id: string;
  schedule_code: string;
  schedule_name: string;
  description: string | null;
  is_controlled: boolean;
  is_active: boolean;
  display_order: number;
}

interface DrugCategory {
  id: string;
  category_code: string;
  category_name: string;
  description: string | null;
  parent_category_id: string | null;
  is_active: boolean;
  display_order: number;
}

export function useDrugForms() {
  return useQuery({
    queryKey: ['drug-forms'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drug_forms')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      return data as DrugForm[];
    },
    staleTime: 30 * 60 * 1000, // Cache for 30 minutes
  });
}

export function useDrugScheduleTypes() {
  return useQuery({
    queryKey: ['drug-schedule-types'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drug_schedule_types')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      return data as DrugScheduleType[];
    },
    staleTime: 30 * 60 * 1000,
  });
}

export function useDrugCategories() {
  return useQuery({
    queryKey: ['drug-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drug_categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      return data as DrugCategory[];
    },
    staleTime: 30 * 60 * 1000,
  });
}

// Combined hook for all drug lookups
export function useDrugLookups() {
  const forms = useDrugForms();
  const schedules = useDrugScheduleTypes();
  const categories = useDrugCategories();

  return {
    forms: forms.data ?? [],
    schedules: schedules.data ?? [],
    categories: categories.data ?? [],
    isLoading: forms.isLoading || schedules.isLoading || categories.isLoading,
    error: forms.error || schedules.error || categories.error,
  };
}
