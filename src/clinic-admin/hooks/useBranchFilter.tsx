import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from './useClinicAdminAuth';
import { useBranchMode } from '@/hooks/useBranchMode';

interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
}

interface BranchFilterContextType {
  branches: Branch[];
  selectedBranchId: string | null;
  setSelectedBranchId: (id: string | null) => void;
  loading: boolean;
  /** False while the clinic runs single-branch — hide branch selectors/columns. */
  isMultiBranch: boolean;
  /** The only branch id when single-branch, else null. */
  singleBranchId: string | null;
  branchCount: number;
}

const BranchFilterContext = createContext<BranchFilterContextType | undefined>(undefined);

export const BranchFilterProvider = ({ children }: { children: ReactNode }) => {
  const { clinicId } = useClinicAdminAuth();
  const { isMultiBranch, singleBranchId, branchCount, loading: modeLoading } = useBranchMode(clinicId);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const { data: branchData, isLoading: branchesLoading } = useQuery({
    queryKey: ['clinic-branches', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');

      if (error) throw error;
      return (data || []) as Branch[];
    },
    enabled: !!clinicId,
    staleTime: 30_000,
  });

  const branches = branchData || [];

  // Single-branch clinics have no picker, so pin the filter to the only branch.
  useEffect(() => {
    if (!modeLoading && !isMultiBranch && singleBranchId && selectedBranchId !== singleBranchId) {
      setSelectedBranchId(singleBranchId);
    }
  }, [modeLoading, isMultiBranch, singleBranchId, selectedBranchId]);

  // Clean up selection if previously selected branch was deleted or deactivated
  useEffect(() => {
    if (selectedBranchId && branches.length > 0 && !branches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(singleBranchId || null);
    }
  }, [branches, selectedBranchId, singleBranchId]);

  return (
    <BranchFilterContext.Provider
      value={{
        branches,
        selectedBranchId,
        setSelectedBranchId,
        loading: branchesLoading || modeLoading,
        isMultiBranch,
        singleBranchId,
        branchCount,
      }}
    >
      {children}
    </BranchFilterContext.Provider>
  );
};

export const useOptionalBranchFilter = () => useContext(BranchFilterContext);

export const useBranchFilter = () => {
  const context = useOptionalBranchFilter();
  if (!context) {
    throw new Error('useBranchFilter must be used within a BranchFilterProvider');
  }
  return context;
};
