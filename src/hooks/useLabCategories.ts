import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export interface LabCategory {
  id: string;
  category_code: string;
  category_name: string;
  description: string | null;
  color_bg: string;
  color_text: string;
  display_order: number;
  is_active: boolean;
  clinic_id: string | null;
}

export const useLabCategories = () => {
  const { clinic } = useClinic();

  const { data: categories = [], isLoading, error } = useQuery({
    queryKey: ['lab-test-categories', clinic?.id],
    queryFn: async () => {
      let query = supabase
        .from('lab_test_categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      // Fetch global + clinic-specific categories
      if (clinic?.id) {
        query = query.or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`);
      } else {
        query = query.is('clinic_id', null);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as LabCategory[];
    },
  });
  // Get color classes for a category
  const getCategoryColor = (categoryCode: string): string => {
    const category = categories.find(c => c.category_code === categoryCode);
    return category 
      ? `${category.color_bg} ${category.color_text}`
      : 'bg-gray-100 text-gray-700';
  };

  // Get category label
  const getCategoryLabel = (categoryCode: string): string => {
    const category = categories.find(c => c.category_code === categoryCode);
    return category?.category_name ?? categoryCode;
  };

  // Get options for Select component
  const categoryOptions = categories.map(c => ({
    value: c.category_code,
    label: c.category_name,
  }));

  return {
    categories,
    categoryOptions,
    getCategoryColor,
    getCategoryLabel,
    isLoading,
    error,
  };
};
