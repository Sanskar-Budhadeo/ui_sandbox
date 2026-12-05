import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Loader2 } from 'lucide-react';
import { staffLandingRoute, staffStationRoute } from '../lib/staffLanding';

interface StaffRoleRouterProps {
  /**
   * 'landing' (default) sends every role to the shared clinic calendar.
   * 'station' sends the role to its own station screen.
   */
  target?: 'landing' | 'station';
}

export const StaffRoleRouter = ({ target = 'landing' }: StaffRoleRouterProps) => {
  const { staffProfile, loading } = useStaffAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      console.warn('⏰ StaffRoleRouter: Loading timed out after 8s');
      setTimedOut(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  if (loading && !timedOut) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!staffProfile) {
    return <Navigate to="/login" replace />;
  }

  const targetRoute =
    target === 'station'
      ? staffStationRoute(staffProfile.staff_role)
      : staffLandingRoute(staffProfile.staff_role);
  return <Navigate to={targetRoute} replace />;
};
