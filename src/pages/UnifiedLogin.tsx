import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, LogIn, Shield, Stethoscope, BarChart3, Users, Star } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { ModernHeader } from '@/components/layout/ModernHeader';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { MobilePortalLoginLayout } from './MobilePortalLoginLayout';
import { getRoleHomeRoute } from '@/lib/auth/roleHome';
import { useTenant } from '@/contexts/TenantContext';

export default function UnifiedLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const roles = useUserRoles();
  const { isMobile } = useMobileDetection();
  const { tenant } = useTenant();
  const hasNavigated = useRef(false);

  useEffect(() => {
    const isOnLoginPage = location.pathname === '/login' || location.pathname === '/portal-login';
    if (!user || hasNavigated.current || !isOnLoginPage) return;

    const userType = user.user_metadata?.user_type as string | undefined;

    // Fast path: user_type from auth metadata (avoids waiting on roles for portal users)
    if (userType && userType !== 'consumer') {
      hasNavigated.current = true;
      navigate(getRoleHomeRoute(undefined, userType), { replace: true });
      return;
    }

    if (roles.loading) return;
    hasNavigated.current = true;

    const from = (location.state as any)?.from?.pathname;
    const returnTo = (location.state as any)?.returnTo;
    if (returnTo) { navigate(returnTo, { replace: true }); return; }
    if (from && from !== '/login' && from !== '/portal-login' && from !== '/') {
      navigate(from, { replace: true });
      return;
    }

    const isLocalDev =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    if (isLocalDev && location.pathname === '/portal-login') {
      hasNavigated.current = true;
      const from = (location.state as any)?.from?.pathname;
      const returnTo = (location.state as any)?.returnTo;
      if (returnTo) { navigate(returnTo, { replace: true }); return; }
      if (from && from !== '/login' && from !== '/portal-login' && from !== '/') {
        navigate(from, { replace: true });
        return;
      }
      navigate('/doctor/calendar', { replace: true });
      return;
    }

    navigate(getRoleHomeRoute(roles.primaryRole, userType), { replace: true });
  }, [user?.id, roles.loading, roles.primaryRole, location.pathname]);

  useEffect(() => {
    if (!user) hasNavigated.current = false;
  }, [user]);

  const handleForgotPassword = async () => {
    if (!email) {
      toast({ variant: 'destructive', title: 'Email Required', description: 'Please enter your email address first.' });
      return;
    }
    try {
      setIsLoading(true);
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      toast({ title: 'Reset Email Sent', description: 'Check your inbox for a password reset link.' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error', description: err.message || 'Failed to send reset email.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast({ variant: 'destructive', title: 'Login Failed', description: error.message });
      } else {
        toast({ title: 'Login Successful', description: 'Redirecting to your dashboard...' });
      }
    } catch (error) {
      const message = error instanceof Error && error.message === 'Failed to fetch'
        ? 'Cannot reach the authentication service. Please retry in a moment.'
        : error instanceof Error
          ? error.message
          : 'An unexpected error occurred';
      toast({ variant: 'destructive', title: 'Login Failed', description: message });
    } finally {
      setIsLoading(false);
    }
  };

  if (user && roles.loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Redirecting...</p>
          <button
            className="text-sm text-primary hover:underline"
            onClick={() => {
              const isLocalDev =
                typeof window !== 'undefined' &&
                (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
              navigate(
                isLocalDev && location.pathname === '/portal-login'
                  ? '/doctor/calendar'
                  : getRoleHomeRoute(roles.primaryRole, user.user_metadata?.user_type as string | undefined),
                { replace: true },
              );
            }}
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (isMobile) {
    return (
      <MobilePortalLoginLayout
        email={email}
        password={password}
        isLoading={isLoading}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={handleSubmit}
        onForgotPassword={handleForgotPassword}
      />
    );
  }

  const features = [
    { icon: Stethoscope, label: 'Clinic Dashboard', delay: 0.3 },
    { icon: Users, label: 'Patient Management', delay: 0.5 },
    { icon: BarChart3, label: 'Analytics & Reports', delay: 0.7 },
    { icon: Shield, label: 'HIPAA Compliant', delay: 0.9 },
  ];

  return (
    <div className="min-h-screen bg-background">
      <ModernHeader />

      <div className="min-h-[calc(100dvh-3.5rem)] pt-14 grid grid-cols-1 lg:grid-cols-2 lg:min-h-screen">
        {/* Left Hero Panel */}
        <div className="relative hidden lg:flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0a]">
          {/* Emerald decorative orbs */}
          <div className="absolute top-20 left-10 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-48 h-48 bg-emerald-500/15 rounded-full blur-2xl animate-pulse" />
          <div className="absolute top-1/2 left-1/3 w-32 h-32 bg-emerald-500/10 rounded-full blur-xl animate-pulse" style={{ animationDelay: '2s' }} />

          <div className="relative z-10 px-12 py-12 text-center max-w-lg">

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8 }}
              className="mb-8"
            >
              {tenant?.logoUrl ? (
                <img
                  src={tenant.logoUrl}
                  alt={`${tenant.clinicName} logo`}
                  className="mx-auto h-16 w-auto max-w-[220px] object-contain"
                />
              ) : (
                <MediKnoLogo size="md" animated />
              )}
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-heading-xl font-bold text-white mb-3"
            >
              {tenant ? (
                <>{tenant.clinicName} <span className="text-emerald-400">Portal</span></>
              ) : (
                <>Clinic <span className="text-emerald-400">Command Center</span></>
              )}
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-body-md text-white/60 mb-10"
            >
              Manage patients, appointments, and AI-powered diagnostics from one dashboard
            </motion.p>

            {/* Feature pills */}
            <div className="flex flex-wrap justify-center gap-3">
              {features.map((f) => (
                <motion.div
                  key={f.label}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: f.delay }}
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 backdrop-blur-sm"
                >
                  <f.icon className="w-4 h-4 text-emerald-400" />
                  <span className="text-body-xs text-white/80 font-medium">{f.label}</span>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.2 }}
              className="mt-10 flex items-center justify-center gap-1"
            >
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-emerald-400 text-emerald-400" />
              ))}
              <span className="ml-2 text-body-xs text-white/50">Trusted by 500+ clinics</span>
            </motion.div>
          </div>
        </div>

        {/* Tablet / small-screen hero banner */}
        <div className="lg:hidden relative overflow-hidden bg-[#0a0a0a] px-6 py-6 md:py-8 text-center">
          <div className="absolute -top-16 left-1/4 w-56 h-56 bg-emerald-500/15 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-20 right-1/4 w-40 h-40 bg-emerald-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="relative z-10 mx-auto max-w-2xl">
            <div className="mx-auto inline-flex items-center gap-2">
              {tenant?.logoUrl ? (
                <img src={tenant.logoUrl} alt={`${tenant.clinicName} logo`} className="h-8 w-auto max-w-[140px] object-contain" />
              ) : (
                <MediKnoLogo size="sm" animated={false} />
              )}
              <h2 className="text-heading-lg font-bold text-white leading-none">{tenant?.clinicName ?? 'MediKno'}</h2>
            </div>

            <p className="text-body-sm text-white/60 mt-1">
              {tenant ? (
                <span className="text-emerald-400">Clinic Portal</span>
              ) : (
                <>Clinic <span className="text-emerald-400">Command Center</span></>
              )}
            </p>
            <div className="mt-4 hidden sm:flex flex-nowrap items-center justify-center gap-2 overflow-x-auto no-scrollbar">
              {features.map((f) => (
                <div
                  key={f.label}
                  className="flex shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25"
                >
                  <f.icon className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-body-xs text-white/80 font-medium whitespace-nowrap">{f.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="flex items-start lg:items-center justify-center px-6 py-8 md:px-10 md:py-10 lg:p-12">

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-full max-w-md mx-auto"
          >

            <div className="bg-card/95 backdrop-blur-sm border border-border/50 rounded-2xl shadow-xl overflow-hidden">
              {/* Title */}
              <div className="p-6 pb-3 text-center">
                <h1 className="text-heading-lg font-bold text-foreground">Welcome Back</h1>
                <p className="text-body-sm text-muted-foreground mt-1">
                  {tenant ? `Sign in to ${tenant.clinicName}` : 'Sign in to access your dashboard'}
                </p>
              </div>

              {/* Form */}
              <div className="px-6 pb-5">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-body-sm">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={isLoading}
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password" className="text-body-sm">Password</Label>
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-xs text-primary hover:underline font-medium"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={isLoading}
                      className="h-10"
                    />
                  </div>
                  <Button type="submit" className="w-full h-10" disabled={isLoading}>
                    {isLoading ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
                    ) : (
                      <><LogIn className="mr-2 h-4 w-4" />Sign In</>
                    )}
                  </Button>
                </form>

                <div className="mt-4 text-center text-sm text-muted-foreground">
                  <p>
                    Don't have an account?{' '}
                    <button onClick={() => navigate('/auth')} className="text-primary hover:underline font-medium">
                      Sign up
                    </button>
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-3 bg-muted/20 border-t border-border/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3 text-[11px] text-muted-foreground">
                    <div className="flex items-center space-x-1">
                      <div className="w-1.5 h-1.5 bg-success rounded-full" />
                      <span>Secure</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <div className="w-1.5 h-1.5 bg-info rounded-full" />
                      <span>HIPAA</span>
                    </div>
                  </div>
                  <Link to="/login" className="text-[11px] text-primary hover:text-primary/80 font-medium">
                    Patient Login →
                  </Link>
                </div>
              </div>
            </div>

            <p className="text-center text-[11px] text-muted-foreground mt-4">
              © 2025 MediKno. All rights reserved.
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
