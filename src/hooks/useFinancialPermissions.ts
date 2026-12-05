import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';

export type FinancialRole =
  | 'owner'
  | 'manager'
  | 'accountant'
  | 'front_desk'
  | 'doctor'
  | 'super_admin'
  | 'staff';

export interface FinancialPermissions {
  loading: boolean;
  role: FinancialRole;
  roleTitle: string;
  isOwner: boolean;
  isManagerOrAccountant: boolean;
  isFrontDesk: boolean;
  canGenerateBills: boolean;
  canLogPayments: boolean;
  canSubmitBlindCloseout: boolean;
  canApproveRefunds: boolean;
  canVoidInvoices: boolean;
  canOverrideDiscounts: boolean;
  canViewProfitMargins: boolean;
  canViewDoctorPayouts: boolean;
  canReviewVariance: boolean;
}

export function useFinancialPermissions(customClinicId?: string): FinancialPermissions {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const activeClinicId = customClinicId || clinic?.id;

  const [state, setState] = useState<FinancialPermissions>({
    loading: true,
    role: 'staff',
    roleTitle: 'Staff',
    isOwner: false,
    isManagerOrAccountant: false,
    isFrontDesk: true,
    canGenerateBills: true,
    canLogPayments: true,
    canSubmitBlindCloseout: true,
    canApproveRefunds: false,
    canVoidInvoices: false,
    canOverrideDiscounts: false,
    canViewProfitMargins: false,
    canViewDoctorPayouts: false,
    canReviewVariance: false,
  });

  useEffect(() => {
    let isMounted = true;

    async function evaluatePermissions() {
      if (!user) {
        if (isMounted) setState((prev) => ({ ...prev, loading: false }));
        return;
      }

      try {
        // 1. Check Super Admin
        const { data: adminRow } = await supabase
          .from('admin_users')
          .select('role')
          .eq('user_id', user.id)
          .maybeSingle();

        if (adminRow) {
          if (!isMounted) return;
          setState({
            loading: false,
            role: 'super_admin',
            roleTitle: 'Super Administrator',
            isOwner: true,
            isManagerOrAccountant: true,
            isFrontDesk: false,
            canGenerateBills: true,
            canLogPayments: true,
            canSubmitBlindCloseout: true,
            canApproveRefunds: true,
            canVoidInvoices: true,
            canOverrideDiscounts: true,
            canViewProfitMargins: true,
            canViewDoctorPayouts: true,
            canReviewVariance: true,
          });
          return;
        }

        // 2. Check Clinic Admin (Owner or Manager)
        if (activeClinicId) {
          const { data: clinicAdmin } = await supabase
            .from('clinic_admins')
            .select('admin_role')
            .eq('user_id', user.id)
            .eq('clinic_id', activeClinicId)
            .maybeSingle();

          if (clinicAdmin) {
            const isOwner = clinicAdmin.admin_role === 'owner';
            const role: FinancialRole = isOwner ? 'owner' : 'manager';

            if (!isMounted) return;
            setState({
              loading: false,
              role,
              roleTitle: isOwner ? 'Clinic Owner' : 'Clinic Manager',
              isOwner,
              isManagerOrAccountant: true,
              isFrontDesk: false,
              canGenerateBills: true,
              canLogPayments: true,
              canSubmitBlindCloseout: true,
              canApproveRefunds: true,
              canVoidInvoices: true,
              canOverrideDiscounts: true,
              canViewProfitMargins: isOwner,
              canViewDoctorPayouts: isOwner,
              canReviewVariance: true,
            });
            return;
          }
        }

        // 3. Check Branch Staff Role
        let staffQuery = supabase
          .from('branch_staff')
          .select('staff_role, clinic_id')
          .eq('user_id', user.id)
          .eq('is_active', true);

        if (activeClinicId) {
          staffQuery = staffQuery.eq('clinic_id', activeClinicId);
        }

        const { data: staffList } = await staffQuery;
        const staff = staffList?.[0];

        if (staff) {
          const staffRole = (staff.staff_role as string) || 'front_desk';
          const isManagerOrAccountant = ['manager', 'accountant', 'branch_admin'].includes(staffRole);
          const isFrontDesk = ['front_desk', 'receptionist', 'billing_staff'].includes(staffRole);

          let role: FinancialRole = 'staff';
          let roleTitle = 'Staff Member';

          if (staffRole === 'manager' || staffRole === 'branch_admin') {
            role = 'manager';
            roleTitle = 'Branch Manager';
          } else if (staffRole === 'accountant') {
            role = 'accountant';
            roleTitle = 'Clinic Accountant';
          } else if (isFrontDesk) {
            role = 'front_desk';
            roleTitle = 'Front Desk / Cashier';
          }

          if (!isMounted) return;
          setState({
            loading: false,
            role,
            roleTitle,
            isOwner: false,
            isManagerOrAccountant,
            isFrontDesk,
            canGenerateBills: true,
            canLogPayments: true,
            canSubmitBlindCloseout: true,
            canApproveRefunds: isManagerOrAccountant,
            canVoidInvoices: isManagerOrAccountant,
            canOverrideDiscounts: isManagerOrAccountant,
            canViewProfitMargins: false,
            canViewDoctorPayouts: false,
            canReviewVariance: isManagerOrAccountant,
          });
          return;
        }

        // 4. Fallback Default
        if (isMounted) {
          setState((prev) => ({
            ...prev,
            loading: false,
            role: 'front_desk',
            roleTitle: 'Front Desk',
            canGenerateBills: true,
            canLogPayments: true,
            canSubmitBlindCloseout: true,
            canApproveRefunds: false,
            canVoidInvoices: false,
            canOverrideDiscounts: false,
            canViewProfitMargins: false,
            canViewDoctorPayouts: false,
            canReviewVariance: false,
          }));
        }
      } catch (err) {
        console.error('Error evaluating financial permissions:', err);
        if (isMounted) setState((prev) => ({ ...prev, loading: false }));
      }
    }

    evaluatePermissions();

    return () => {
      isMounted = false;
    };
  }, [user?.id, activeClinicId]);

  return state;
}
