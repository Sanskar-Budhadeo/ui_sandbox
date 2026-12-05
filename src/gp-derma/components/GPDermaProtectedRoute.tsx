import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { getCachedRole, setCachedRole, clearCachedRole } from '@/lib/deviceSession';


interface Props { children: React.ReactNode }

export const GPDermaProtectedRoute: React.FC<Props> = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();
  const [access, setAccess] = useState<'allowed' | 'pending' | 'denied' | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setAccess('denied'); return; }
    // Role is checked once at login and remembered on this device.
    const cached = getCachedRole('gp-derma', user.id);
    if (cached === 'allowed') setAccess('allowed');
    (async () => {
      try {
        const [{ data: gp, error: e1 }, { data: cAdmin, error: e2 }, { data: sAdmin, error: e3 }] = await Promise.all([
          supabase.from('gp_profiles').select('id,is_active,is_verified,registration_status').eq('user_id', user.id).maybeSingle(),
          supabase.from('clinic_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
          supabase.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle(),
        ]);
        if (cAdmin || sAdmin) {
          setCachedRole('gp-derma', user.id, 'allowed');
          setAccess('allowed');
          return;
        }
        // A failed check (network) never logs anyone out.
        if (e1 || e2 || e3) {
          if (!cached) setAccess('allowed');
          return;
        }
        if (!gp) {
          clearCachedRole('gp-derma');
          setAccess('denied');
          return;
        }
        const ok = gp.is_active && gp.is_verified && gp.registration_status === 'approved';
        if (ok) setCachedRole('gp-derma', user.id, 'allowed'); else clearCachedRole('gp-derma');
        setAccess(ok ? 'allowed' : 'pending');
      } catch {
        if (!cached) setAccess('allowed');
      }
    })();
  }, [user?.id, authLoading]);

  if ((authLoading && !getCachedRole('gp-derma', user?.id)) || access === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/gp-derma/login" state={{ from: location }} replace />;
  if (access === 'pending') return <Navigate to="/gp-derma/status" replace />;
  if (access === 'denied') return <Navigate to="/gp-derma/login" replace />;
  // Bottom navigation is rendered once by GPDermaShell.
  return <>{children}</>;
};

export default GPDermaProtectedRoute;
