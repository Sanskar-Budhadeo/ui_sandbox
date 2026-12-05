import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export const INDIAN_GSTIN_REGEX = /^(0[1-9]|[1-2][0-9]|3[0-8]|97|99)[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export interface PharmacyBillingConfig {
  id?: string;
  clinic_id: string;
  branch_id: string | null;
  is_separate_entity: boolean;
  pharmacy_business_name: string;
  pharmacy_gstin: string;
  drug_license_number: string;
  pharmacy_registered_address: string;
  separate_bank_settlement: boolean;
  financial_account_id: string | null;
  pharmacy_upi_id: string;
  invoice_prefix: string;
  pharmacy_contact_phone: string;
  pharmacy_contact_email: string;
  updated_at?: string;
}

export interface PharmacyBillingDefaults {
  clinic_name: string | null;
  clinic_gstin: string | null;
  clinic_address: string | null;
  branch_name: string | null;
  branch_gstin: string | null;
  branch_address: string | null;
  primary_account_id: string | null;
  primary_account_name: string | null;
  primary_account_type: string | null;
}

export interface PharmacyBillingApiResponse {
  config: PharmacyBillingConfig | null;
  defaults: PharmacyBillingDefaults;
}

export function validateIndianGstin(gstin: string): { isValid: boolean; error?: string } {
  const trimmed = (gstin || '').trim().toUpperCase();
  if (!trimmed) {
    return { isValid: false, error: 'GSTIN is required' };
  }
  if (trimmed.length !== 15) {
    return { isValid: false, error: 'GSTIN must be exactly 15 characters' };
  }
  const stateCode = trimmed.slice(0, 2);
  const stateNum = parseInt(stateCode, 10);
  const isValidState = (stateNum >= 1 && stateNum <= 38) || stateCode === '97' || stateCode === '99';
  if (!isValidState) {
    return { isValid: false, error: 'Invalid Indian state code (must be 01–38, 97, or 99)' };
  }
  if (!INDIAN_GSTIN_REGEX.test(trimmed)) {
    return { isValid: false, error: 'Invalid GSTIN format (e.g. 27AAAAA0000A1Z5)' };
  }
  return { isValid: true };
}

export function validatePharmacyBillingForm(
  config: Partial<PharmacyBillingConfig>
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (config.is_separate_entity) {
    if (!config.pharmacy_business_name?.trim()) {
      errors.pharmacy_business_name = 'Pharmacy business name is mandatory';
    }

    const gstinCheck = validateIndianGstin(config.pharmacy_gstin || '');
    if (!gstinCheck.isValid) {
      errors.pharmacy_gstin = gstinCheck.error || 'Invalid GSTIN';
    }

    if (!config.drug_license_number?.trim()) {
      errors.drug_license_number = 'Drug licence number is mandatory';
    }

    if (!config.pharmacy_registered_address?.trim()) {
      errors.pharmacy_registered_address = 'Pharmacy registered address is mandatory';
    }

    if (config.separate_bank_settlement && !config.financial_account_id) {
      errors.financial_account_id = 'Bank account is required when separate bank settlement is enabled';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function usePharmacyBillingConfig(clinicId?: string, branchId?: string | null) {
  const queryClient = useQueryClient();
  const queryKey = ['pharmacy-billing-config', clinicId, branchId || 'all'];

  const { data, isLoading, error, refetch } = useQuery<PharmacyBillingApiResponse>({
    queryKey,
    enabled: !!clinicId,
    queryFn: async () => {
      const { data: response, error: rpcError } = await supabase.rpc(
        'get_pharmacy_billing_config' as any,
        {
          p_clinic_id: clinicId,
          p_branch_id: branchId || null,
        }
      );

      if (rpcError) throw rpcError;
      return (response as unknown as PharmacyBillingApiResponse) || {
        config: null,
        defaults: {
          clinic_name: null,
          clinic_gstin: null,
          clinic_address: null,
          branch_name: null,
          branch_gstin: null,
          branch_address: null,
          primary_account_id: null,
          primary_account_name: null,
          primary_account_type: null,
        },
      };
    },
  });

  const mutation = useMutation({
    mutationFn: async (payload: Partial<PharmacyBillingConfig>) => {
      if (!clinicId) throw new Error('Clinic ID is required');

      const { data: response, error: rpcError } = await supabase.rpc(
        'save_pharmacy_billing_config' as any,
        {
          p_clinic_id: clinicId,
          p_config: payload,
          p_branch_id: branchId || null,
        }
      );

      if (rpcError) throw rpcError;
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ['pharmacy-billing-config', clinicId] });
      toast.success('Pharmacy billing configuration saved successfully');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to save pharmacy billing configuration');
    },
  });

  return {
    config: data?.config || null,
    defaults: data?.defaults || null,
    isLoading,
    error,
    refetch,
    saveConfig: mutation.mutateAsync,
    isSaving: mutation.isPending,
  };
}
