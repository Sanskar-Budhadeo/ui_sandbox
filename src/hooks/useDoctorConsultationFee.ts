import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface DoctorBranchFee {
  id: string;
  clinic_id: string;
  doctor_id: string;
  branch_id: string | null;
  consultation_fee: number;
  follow_up_fee: number | null;
  emergency_fee: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type FeeFormData = {
  doctor_id: string;
  branch_id: string | null;
  consultation_fee: number;
  follow_up_fee?: number | null;
  emergency_fee?: number | null;
};

export const useDoctorBranchFees = (clinicId: string | null) => {
  const [fees, setFees] = useState<DoctorBranchFee[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchFees = useCallback(async () => {
    if (!clinicId) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('doctor_branch_fees' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('created_at');
      if (error) throw error;
      setFees((data as unknown as DoctorBranchFee[]) || []);
    } catch (err: any) {
      console.error('Failed to fetch doctor fees:', err);
      setFees([]);
    } finally {
      setIsLoading(false);
    }
  }, [clinicId]);

  useEffect(() => { fetchFees(); }, [fetchFees]);

  const upsertFee = async (data: FeeFormData) => {
    if (!clinicId) return;
    try {
      const { error } = await supabase
        .from('doctor_branch_fees' as any)
        .upsert(
          { ...data, clinic_id: clinicId, is_active: true } as any,
          { onConflict: 'clinic_id,doctor_id,branch_id' }
        );
      if (error) throw error;
      toast.success('Fee saved');
      fetchFees();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save fee');
    }
  };

  const deleteFee = async (id: string) => {
    try {
      const { error } = await supabase
        .from('doctor_branch_fees' as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Fee removed');
      fetchFees();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  /** Resolve the fee for a specific doctor+branch with fallback chain */
  const resolveFee = (doctorId: string, branchId?: string | null): {
    consultation_fee: number | null;
    follow_up_fee: number | null;
    emergency_fee: number | null;
    source: 'branch' | 'doctor_default' | null;
  } => {
    // 1. Exact branch match
    if (branchId) {
      const branchFee = fees.find(f => f.doctor_id === doctorId && f.branch_id === branchId);
      if (branchFee) return {
        consultation_fee: branchFee.consultation_fee,
        follow_up_fee: branchFee.follow_up_fee,
        emergency_fee: branchFee.emergency_fee,
        source: 'branch',
      };
    }
    // 2. Doctor clinic-wide default (branch_id IS NULL)
    const defaultFee = fees.find(f => f.doctor_id === doctorId && !f.branch_id);
    if (defaultFee) return {
      consultation_fee: defaultFee.consultation_fee,
      follow_up_fee: defaultFee.follow_up_fee,
      emergency_fee: defaultFee.emergency_fee,
      source: 'doctor_default',
    };
    return { consultation_fee: null, follow_up_fee: null, emergency_fee: null, source: null };
  };

  return { fees, isLoading, upsertFee, deleteFee, resolveFee, refetch: fetchFees };
};
