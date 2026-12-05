import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';

export const useClinicAdminAuth = () => {
  const { user, loading: authLoading } = useAuth();
  const { clinic, loading: clinicLoading, error } = useClinic();

  return {
    user,
    clinic,
    clinicId: clinic?.id || null,
    loading: authLoading || clinicLoading,
    error
  };
};

export default useClinicAdminAuth;
