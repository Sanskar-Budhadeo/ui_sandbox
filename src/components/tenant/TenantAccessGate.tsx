import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useTenant } from '@/contexts/TenantContext';
import { Button } from '@/components/ui/button';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { isPublicPatientPath } from '@/lib/publicPatientPaths';

type GateState = 'idle' | 'checking' | 'allowed' | 'denied';

/**
 * On a clinic-owned hostname (custom domain or clinic subdomain), a signed-in
 * account must belong to *that* clinic. Anyone else is signed out immediately
 * and never enters the portal.
 *
 * Hostname is routing, not authorization — `clinic_id` RLS remains the real
 * security boundary. This gate exists so a user from clinic B cannot browse
 * clinic A's branded portal shell.
 */
export const TenantAccessGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, loading: tenantLoading } = useTenant();
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<GateState>('idle');
  const { pathname } = useLocation();
  const publicForm = isPublicPatientPath(pathname);

  useEffect(() => {
    // A patient's existing login must not gate a token-authorized public form.
    if (publicForm) return;
    if (tenantLoading || authLoading) return;

    // Platform hostname, or nobody signed in yet → nothing to gate.
    if (!tenant || !user) {
      setState('idle');
      return;
    }

    let active = true;
    setState('checking');
    (async () => {
      const { data, error } = await supabase.rpc('tenant_login_allowed', {
        _user_id: user.id,
        _clinic_id: tenant.clinicId,
      });
      if (!active) return;

      // Fail closed on an explicit "no"; a transient network error should not
      // lock a legitimate clinic user out of their own portal.
      if (error) {
        setState('allowed');
        return;
      }
      if (data === true) {
        setState('allowed');
        return;
      }
      setState('denied');
      await supabase.auth.signOut();
    })();

    return () => { active = false; };
  }, [tenant?.clinicId, user?.id, tenantLoading, authLoading, publicForm]);

  if (publicForm) return <>{children}</>;

  if (tenant && user && state === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
        <div className="text-center">
          <Loader2 className="h-7 w-7 animate-spin mx-auto mb-3 text-emerald-400" />
          <p className="text-body-sm text-white/60">Verifying your access to {tenant.clinicName}…</p>
        </div>
      </div>
    );
  }

  if (tenant && state === 'denied') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] px-6">
        <div className="w-full max-w-md rounded-2xl bg-card/95 border border-border/50 shadow-xl p-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <ShieldAlert className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="text-heading-sm font-semibold text-foreground">Access not allowed</h1>
          <p className="text-body-sm text-muted-foreground mt-2">
            This account does not belong to {tenant.clinicName}. You have been signed out.
          </p>
          <p className="text-body-xs text-muted-foreground mt-2">
            If you work with another clinic, please sign in on that clinic's own address.
          </p>
          <Button className="w-full h-10 mt-5" onClick={() => setState('idle')}>
            Back to sign in
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
