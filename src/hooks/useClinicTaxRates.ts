import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ClinicTaxRate {
  id: string;
  clinic_id: string;
  tax_name: string;
  tax_percent: number;
  applies_to: string;
  hsn_sac_code: string | null;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type TaxRateFormData = {
  tax_name: string;
  tax_percent: number;
  applies_to: string;
  hsn_sac_code: string;
  is_default: boolean;
  is_active: boolean;
};

export const useClinicTaxRates = (clinicId: string | null) => {
  const [taxRates, setTaxRates] = useState<ClinicTaxRate[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchTaxRates = useCallback(async () => {
    if (!clinicId) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('clinic_tax_rates' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setTaxRates((data as unknown as ClinicTaxRate[]) || []);
    } catch (err: any) {
      console.error('Failed to fetch tax rates:', err);
      setTaxRates([]);
    } finally {
      setIsLoading(false);
    }
  }, [clinicId]);

  useEffect(() => { fetchTaxRates(); }, [fetchTaxRates]);

  const addTaxRate = async (data: TaxRateFormData) => {
    if (!clinicId) return;
    try {
      const { error } = await supabase
        .from('clinic_tax_rates' as any)
        .insert({ ...data, clinic_id: clinicId } as any);
      if (error) throw error;
      toast.success('Tax rate added');
      fetchTaxRates();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add tax rate');
    }
  };

  const updateTaxRate = async (id: string, data: Partial<TaxRateFormData>) => {
    try {
      const { error } = await supabase
        .from('clinic_tax_rates' as any)
        .update(data as any)
        .eq('id', id);
      if (error) throw error;
      toast.success('Tax rate updated');
      fetchTaxRates();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update');
    }
  };

  const deleteTaxRate = async (id: string) => {
    try {
      const { error } = await supabase
        .from('clinic_tax_rates' as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Tax rate deleted');
      fetchTaxRates();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  return { taxRates, isLoading, addTaxRate, updateTaxRate, deleteTaxRate, refetch: fetchTaxRates };
};
