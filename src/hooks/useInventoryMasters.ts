import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export interface BrandOption {
  id: string;
  brand_name: string;
  brand_code: string;
  manufacturer_name: string | null;
}

export interface ProductCategoryOption {
  id: string;
  category_name: string;
  category_code: string;
  parent_id: string | null;
  level: number;
}

export interface StorageLocationOption {
  id: string;
  location_name: string;
  location_code: string;
}

export interface DrugMasterOption {
  id: string;
  drug_name: string;
  generic_name: string | null;
  strength: string | null;
  drug_form: string | null;
  drug_code: string | null;
  hsn_code: string | null;
  manufacturer: string | null;
  schedule_type: string | null;
  is_controlled: boolean;
}

export function useBrandsLookup() {
  const { clinic } = useClinic();
  return useQuery({
    queryKey: ['brands-lookup', clinic?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('brands')
        .select('id, brand_name, brand_code, manufacturer_name')
        .eq('is_active', true)
        .order('brand_name');
      if (error) throw error;
      return (data || []) as BrandOption[];
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useProductCategoriesLookup() {
  return useQuery({
    queryKey: ['product-categories-lookup'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_categories' as any)
        .select('id, category_name, category_code, parent_id, level')
        .eq('is_active', true)
        .order('display_order');
      if (error) {
        console.warn('Product categories not available:', error);
        return [];
      }
      return (data || []) as unknown as ProductCategoryOption[];
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useStorageLocationsLookup(branchId?: string | null) {
  const { clinic } = useClinic();
  return useQuery({
    queryKey: ['storage-locations-lookup', clinic?.id, branchId],
    queryFn: async () => {
      if (!clinic?.id) return [];
      let query = supabase
        .from('storage_locations' as any)
        .select('id, location_name, location_code')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .order('location_name');
      if (branchId) {
        query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
      }
      const { data, error } = await query;
      if (error) {
        console.warn('Storage locations not available:', error);
        return [];
      }
      return (data || []) as unknown as StorageLocationOption[];
    },
    enabled: !!clinic?.id,
    staleTime: 10 * 60 * 1000,
  });
}

export function useDrugMasterSearch(searchTerm: string) {
  return useQuery({
    queryKey: ['drug-master-search', searchTerm],
    queryFn: async () => {
      if (!searchTerm || searchTerm.length < 2) return [];
      const { data, error } = await supabase
        .from('drug_master')
        .select('id, drug_name, generic_name, strength, drug_form, drug_code, hsn_code, manufacturer, schedule_type, is_controlled')
        .eq('is_active', true)
        .or(`drug_name.ilike.%${searchTerm}%,generic_name.ilike.%${searchTerm}%`)
        .limit(20);
      if (error) throw error;
      return (data || []) as DrugMasterOption[];
    },
    enabled: searchTerm.length >= 2,
    staleTime: 5 * 60 * 1000,
  });
}

export interface DrugBrandOption {
  id: string;
  drug_master_id: string | null;
  brand_name: string;
  manufacturer: string | null;
  strength: string | null;
  pack_size: string | null;
  pack_unit: string | null;
  mrp: number | null;
  is_active: boolean;
}

export function useDrugBrandsLookup(clinicId?: string | null) {
  return useQuery({
    queryKey: ['drug-brands-lookup', clinicId],
    queryFn: async () => {
      let query = supabase
        .from('drug_brands')
        .select('*')
        .eq('is_active', true)
        .order('brand_name');
      if (clinicId) {
        query = query.or(`clinic_id.eq.${clinicId},clinic_id.is.null`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as unknown as DrugBrandOption[];
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useDrugMasterLookup() {
  return useQuery({
    queryKey: ['drug-master-lookup'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drug_master')
        .select('id, drug_name, generic_name, strength, drug_form, drug_code, manufacturer, schedule_type, is_controlled')
        .eq('is_active', true)
        .order('drug_name');
      if (error) throw error;
      return (data || []) as DrugMasterOption[];
    },
    staleTime: 10 * 60 * 1000,
  });
}
