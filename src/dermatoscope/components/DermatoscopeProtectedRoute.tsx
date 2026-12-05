import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Smartphone, Monitor } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { getCachedRole, setCachedRole, clearCachedRole } from '@/lib/deviceSession';

interface DermatoscopeProtectedRouteProps {
  children: React.ReactNode;
}

export const DermatoscopeProtectedRoute: React.FC<DermatoscopeProtectedRouteProps> = ({ children }) => {
  const { isDoctor, isAdmin, user, loading } = useDoctorAuth();
  const { isMobile, isTablet } = useMobileDetection();
  const location = useLocation();
  const cachedDoctor = getCachedRole('dermatoscope', user?.id) === 'doctor';
  const [definitelyDenied, setDefinitelyDenied] = React.useState(false);

  // Role is checked once and remembered. Re-checks only act on a clear "no".
  React.useEffect(() => {
    if (loading || !user) return;
    if (isDoctor) { setCachedRole('dermatoscope', user.id, 'doctor'); return; }
    let alive = true;
    (async () => {
      const [d, c, a] = await Promise.all([
        supabase.from('doctor_profiles').select('user_id').eq('user_id', user.id).maybeSingle(),
        supabase.from('clinic_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
        supabase.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle(),
      ]);
      if (!alive || d.error || c.error || a.error) return;
      if (d.data || c.data || a.data) { setCachedRole('dermatoscope', user.id, 'doctor'); return; }
      clearCachedRole('dermatoscope');
      setDefinitelyDenied(true);
    })();
    return () => { alive = false; };
  }, [loading, isDoctor, user?.id]);

  // Show loading while checking authentication (skipped when role is remembered)
  if (loading && !(user && cachedDoctor)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <Navigate to="/dermatoscope-login" state={{ from: location, returnTo: '/dermatoscope' }} replace />;
  }

  // Redirect to home if authenticated but not a doctor
  if (!isDoctor && definitelyDenied) {
    return <Navigate to="/" replace />;
  }
  if (!isDoctor && !cachedDoctor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Mobile-only enforcement (allow tablets for dermatoscopes, admins bypass)
  if (!isMobile && !isTablet && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="text-center p-6">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Smartphone className="w-8 h-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-bold mb-2">Mobile Device Required</h2>
            <p className="text-muted-foreground mb-6">
              Dermatoscope mode is optimized for mobile devices and tablets. 
              Please access this page from your phone or tablet with a dermatoscope attachment.
            </p>
            <div className="flex flex-col gap-3">
              <Button variant="outline" onClick={() => window.location.href = '/doctor'}>
                <Monitor className="w-4 h-4 mr-2" />
                Go to Desktop Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};

export default DermatoscopeProtectedRoute;
