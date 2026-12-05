import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock3, LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

type GPStatus = {
  full_name: string;
  email: string | null;
  registration_status: string;
  rejection_reason: string | null;
  trial_ends_at: string | null;
  is_active: boolean | null;
  is_verified: boolean | null;
};

export const GPDermaStatus: React.FC = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const [status, setStatus] = useState<GPStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase
      .from('gp_profiles')
      .select('full_name,email,registration_status,rejection_reason,trial_ends_at,is_active,is_verified')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!mounted) return;
        setStatus(data as GPStatus | null);
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [authLoading, user?.id]);

  const approved = status?.registration_status === 'approved' && status.is_active && status.is_verified;
  const rejected = status?.registration_status === 'rejected';

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-card border border-border rounded-2xl shadow-xl p-6 text-center">
        <img src={MEDIKNO_LOGO_URL} alt="Medikno" className="h-12 w-12 rounded-2xl object-contain mx-auto mb-4" />
        {loading ? (
          <div className="py-8">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mx-auto" />
            <p className="text-body-sm text-muted-foreground mt-4">Checking registration status...</p>
          </div>
        ) : !user ? (
          <>
            <LogIn className="h-10 w-10 text-primary mx-auto mb-4" />
            <h1 className="text-heading-sm font-bold text-foreground">Sign in to check status</h1>
            <Button asChild className="w-full mt-5">
              <Link to="/gp-derma/login">Open login</Link>
            </Button>
          </>
        ) : approved ? (
          <>
            <ShieldCheck className="h-12 w-12 text-scoring-excellent mx-auto mb-4" />
            <Badge className="mb-3">Approved</Badge>
            <h1 className="text-heading-sm font-bold text-foreground">Your GP-Derma access is active</h1>
            <p className="text-body-sm text-muted-foreground mt-2">
              {status?.trial_ends_at ? `Trial active until ${new Date(status.trial_ends_at).toLocaleDateString()}.` : 'You can start using GP-Derma now.'}
            </p>
            <Button asChild className="w-full mt-5">
              <Link to="/gp-derma">Continue to app</Link>
            </Button>
          </>
        ) : rejected ? (
          <>
            <ShieldAlert className="h-12 w-12 text-destructive mx-auto mb-4" />
            <Badge variant="destructive" className="mb-3">Rejected</Badge>
            <h1 className="text-heading-sm font-bold text-foreground">Registration needs attention</h1>
            <p className="text-body-sm text-muted-foreground mt-2">
              {status?.rejection_reason || 'Please contact Medikno support for next steps.'}
            </p>
            <Button variant="outline" className="w-full mt-5" onClick={() => signOut()}>
              Sign out
            </Button>
          </>
        ) : (
          <>
            <Clock3 className="h-12 w-12 text-scoring-average mx-auto mb-4" />
            <Badge variant="secondary" className="mb-3">Pending approval</Badge>
            <h1 className="text-heading-sm font-bold text-foreground">Your registration is under review</h1>
            <p className="text-body-sm text-muted-foreground mt-2">
              Medikno admin must verify your doctor credentials before login access is enabled.
            </p>
            <Button variant="outline" className="w-full mt-5" onClick={() => signOut()}>
              Sign out
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default GPDermaStatus;