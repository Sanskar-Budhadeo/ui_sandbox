import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface GSTRate {
  id: string;
  rate_code: string;
  rate_percent: number;
  cgst_percent: number | null;
  sgst_percent: number | null;
  hsn_code: string | null;
  description: string | null;
  is_active: boolean;
  display_order: number;
}

export function useGSTRates() {
  const { data: rates = [], isLoading } = useQuery({
    queryKey: ['gst-rates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gst_rates')
        .select('*')
        .eq('is_active', true)
        .order('display_order');
      if (error) throw error;
      return data as GSTRate[];
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  return { rates, isLoading };
}
