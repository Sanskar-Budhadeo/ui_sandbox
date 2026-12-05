import { ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Loader2 } from 'lucide-react';

interface ClinicAdminProtectedRouteProps {
  children: ReactNode;
}

export const ClinicAdminProtectedRoute = ({ children }: ClinicAdminProtectedRouteProps) => {
  const { user, loading: authLoading } = useAuth();
  const { clinic, isClinicAdmin, isClinicOwner, loading: clinicLoading } = useClinic();
  const location = useLocation();
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [systemAdminLoading, setSystemAdminLoading] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      if (authLoading || clinicLoading) return;

      if (!user) {
        setIsAuthorized(false);
        return;
      }

      if (clinic && (isClinicAdmin || isClinicOwner)) {
        setIsAuthorized(true);
        return;
      }

      try {
        setSystemAdminLoading(true);
        // Fallback: allow system admins even when they are not tied to a clinic.
        const { data: adminUser } = await supabase
          .from('admin_users')
          .select('id, role')
          .eq('user_id', user.id)
          .maybeSingle();

        setIsAuthorized(!!adminUser);
      } catch (error) {
        console.error('Error checking clinic admin access:', error);
        setIsAuthorized(false);
      } finally {
        setSystemAdminLoading(false);
      }
    };

    checkAccess();
  }, [user, authLoading, clinicLoading, clinic, isClinicAdmin, isClinicOwner]);

  if (authLoading || clinicLoading || systemAdminLoading || isAuthorized === null) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/portal-login" state={{ from: location }} replace />;
  }

  if (!isAuthorized) {
    return <Navigate to="/doctor" replace />;
  }

  return <>{children}</>;
};
