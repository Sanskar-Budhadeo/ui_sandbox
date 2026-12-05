import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export interface TaxSetting {
  id: string;
  clinic_id: string;
  tax_name: string;
  tax_percent: number;
  is_default: boolean;
  is_active: boolean;
}

// Default tax rate if not configured
const DEFAULT_TAX_RATE = 18;
const DEFAULT_TAX_NAME = 'GST';

export const useClinicTaxSettings = () => {
  const { clinic } = useClinic();
  const [taxSettings, setTaxSettings] = useState<TaxSetting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchTaxSettings = async () => {
      if (!clinic?.id) {
        setIsLoading(false);
        return;
      }

      try {
        // Try to fetch from clinic_tax_settings table (may not exist)
        const { data, error: fetchError } = await supabase
          .from('clinic_tax_settings' as any)
          .select('*')
          .eq('clinic_id', clinic.id)
          .eq('is_active', true)
          .order('is_default', { ascending: false });

        if (fetchError) {
          // Table might not exist - use defaults silently
          console.warn('Tax settings not configured, using defaults');
          setTaxSettings([]);
        } else {
          setTaxSettings((data as unknown as TaxSetting[]) || []);
        }
      } catch (err) {
        console.warn('Error fetching tax settings:', err);
        setTaxSettings([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTaxSettings();
  }, [clinic?.id]);

  // Get the default tax rate
  const defaultTax = taxSettings.find(t => t.is_default) || taxSettings[0];
  const defaultTaxPercent = defaultTax?.tax_percent ?? DEFAULT_TAX_RATE;
  const defaultTaxName = defaultTax?.tax_name ?? DEFAULT_TAX_NAME;

  // Calculate tax amount
  const calculateTax = (amount: number, taxPercent?: number): number => {
    const rate = taxPercent ?? defaultTaxPercent;
    return amount * (rate / 100);
  };

  // Get tax display label (e.g., "GST 18%")
  const getTaxLabel = (taxPercent?: number): string => {
    const rate = taxPercent ?? defaultTaxPercent;
    return `${defaultTaxName} ${rate}%`;
  };

  return {
    taxSettings,
    defaultTaxPercent,
    defaultTaxName,
    calculateTax,
    getTaxLabel,
    isLoading,
    error,
  };
};
