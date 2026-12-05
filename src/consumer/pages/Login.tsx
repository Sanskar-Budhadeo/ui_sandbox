import { RememberDeviceCheckbox } from '@/components/auth/RememberDeviceCheckbox';
/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { AuthForm } from '@/components/auth/AuthForm';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { ConsumerHeader } from '@/consumer/components/ConsumerHeader';
import { MobileLoginLayout } from '@/consumer/components/MobileLoginLayout';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { Shield, Sparkles, Brain, Heart, Star } from 'lucide-react';
import { getRoleHomeRoute } from '@/lib/auth/roleHome';
import { getPortalUrl } from '@/lib/portalUrls';

const Login = () => {
  const { user, loading } = useAuth();
  const roles = useUserRoles();
  const navigate = useNavigate();
  const location = useLocation();
  const { isMobile } = useMobileDetection();
  const [isSignUp, setIsSignUp] = useState(false);
  const hasNavigated = useRef(false);

  useEffect(() => {
    if (!user || roles.loading || hasNavigated.current) return;
    hasNavigated.current = true;
    const userType = user.user_metadata?.user_type as string | undefined;
    const from = (location.state as any)?.from?.pathname;
    if (from && from !== '/login' && from !== '/') {
      navigate(from, { replace: true });
      return;
    }
    navigate(getRoleHomeRoute(roles.primaryRole, userType), { replace: true });
  }, [user?.id, roles.loading, roles.primaryRole, location.pathname, navigate]);

  useEffect(() => {
    if (!user) hasNavigated.current = false;
  }, [user]);

  if (loading || (user && roles.loading)) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-body-md text-muted-foreground">
            {user ? 'Redirecting...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  if (user) {
    // Never leave a signed-in user on an empty page: offer a manual way on.
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-body-md text-muted-foreground">Redirecting...</p>
          <button
            className="text-body-sm text-primary hover:underline"
            onClick={() => navigate(getRoleHomeRoute(roles.primaryRole, user.user_metadata?.user_type as string | undefined), { replace: true })}
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (isMobile) {
    return <MobileLoginLayout />;
  }

  const features = [
    { icon: Brain, label: 'AI-Powered Skin Analysis', delay: 0.3 },
    { icon: Shield, label: 'HIPAA Compliant', delay: 0.5 },
    { icon: Sparkles, label: 'AI-Powered Analysis', delay: 0.7 },
    { icon: Heart, label: 'Made in India', delay: 0.9 },
  ];

  return (
    <div className="min-h-screen bg-background">
      <ConsumerHeader />

      <div className="min-h-[calc(100dvh-3.5rem)] pt-14 grid grid-cols-1 lg:grid-cols-2 lg:min-h-screen">
        {/* Left Hero Panel */}
        <div className="relative hidden lg:flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0a]">
          {/* Emerald decorative orbs */}
          <div className="absolute top-20 left-10 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-48 h-48 bg-emerald-500/15 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/3 w-32 h-32 bg-emerald-500/10 rounded-full blur-xl animate-pulse" style={{ animationDelay: '2s' }} />

          <div className="relative z-10 px-12 text-center max-w-lg">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8 }}
              className="mb-8"
            >
              <MediKnoLogo size="md" animated />
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-heading-xl font-bold text-white mb-3"
            >
              Your Skin, Decoded by <span className="text-emerald-400">AI</span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-body-md text-white/60 mb-10"
            >
              Advanced dermatological analysis powered by artificial intelligence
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

            {/* Trust stars */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.2 }}
              className="mt-10 flex items-center justify-center gap-1"
            >
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-emerald-400 text-emerald-400" />
              ))}
              <span className="ml-2 text-body-xs text-white/50">Trusted by 10,000+ users</span>
            </motion.div>
          </div>
        </div>

        {/* Tablet / small-screen hero banner */}
        <div className="lg:hidden relative overflow-hidden bg-[#0a0a0a] px-6 py-6 md:py-8 text-center">
          <div className="absolute -top-16 left-1/4 w-56 h-56 bg-emerald-500/15 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-20 right-1/4 w-40 h-40 bg-emerald-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="relative z-10 mx-auto max-w-2xl">
            <div className="mx-auto inline-flex items-center gap-2">
              <MediKnoLogo size="sm" animated={false} />
              <h2 className="text-heading-lg font-bold text-white leading-none">MediKno</h2>
            </div>

            <p className="text-body-sm text-white/60 mt-1">
              Your Skin, Decoded by <span className="text-emerald-400">AI</span>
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
                <div className="lg:hidden mb-3" />
                <h1 className="text-heading-lg font-bold text-foreground">
                  {isSignUp ? 'Get Started' : 'Welcome Back'}
                </h1>
                <p className="text-body-sm text-muted-foreground mt-1">
                  {isSignUp ? 'Create your account to begin' : 'Sign in to continue your journey'}
                </p>
              </div>

              {/* Auth Form */}
              <div className="px-6 pb-5">
                <AuthForm
                  isSignUp={isSignUp}
                  onToggleMode={() => setIsSignUp(!isSignUp)}
                />
                <RememberDeviceCheckbox className="mt-3 justify-center" />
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
                    <div className="flex items-center space-x-1">
                      <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                      <span>AI</span>
                    </div>
                  </div>
                  {!(typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()) && (
                    <a
                      href={getPortalUrl('clinic', 'login')}
                      className="text-[11px] text-primary hover:text-primary/80 font-medium"
                    >
                      Doctor Login →
                    </a>
                  )}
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
};

export default Login;
