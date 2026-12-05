import { RememberDeviceCheckbox } from '@/components/auth/RememberDeviceCheckbox';
import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2,
  LogIn,
  Sparkles,
  ShieldCheck,
  Leaf,
  Pill,
  Stethoscope,
  Eye,
  EyeOff,
  Lock,
  Star,
} from 'lucide-react';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useMobileDetection } from '@/hooks/useMobileDetection';

const mediknoLogo = MEDIKNO_LOGO_URL;

export const GPDermaLogin: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast({ title: 'Login failed', description: error.message, variant: 'destructive' });
      return;
    }
    const dest = (location.state as any)?.from?.pathname ?? '/gp-derma';
    navigate(dest, { replace: true });
  };




  // ─────────────────────────── MOBILE ───────────────────────────
  if (isMobile) {
    return (
      <div className="h-[100dvh] w-full flex flex-col bg-[#0a0a0a] overflow-hidden">
        {/* Hero */}
        <div className="relative flex-shrink-0 h-[36%] min-h-[230px] flex flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)]">
          <div className="absolute top-6 left-8 w-48 h-48 bg-emerald-500/25 rounded-full blur-3xl" />
          <div className="absolute bottom-2 right-6 w-40 h-40 bg-emerald-500/15 rounded-full blur-2xl" />
          <div className="absolute top-1/3 right-1/4 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl" />
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 flex flex-col items-center"
          >
            <img
              src={mediknoLogo}
              alt="Medikno"
              className="h-14 w-14 rounded-2xl object-contain bg-white/10 border border-white/15 p-1.5 backdrop-blur-sm"
            />
            <div className="mt-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30">
              <Stethoscope className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-body-xs text-white/80 font-medium">GP Dermatoscope</span>
            </div>
            <p className="mt-3 text-xs text-white/55 text-center max-w-[260px]">
              AI-assisted skin screening for everyday practice
            </p>
          </motion.div>
        </div>

        {/* Bottom sheet */}
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="flex-1 -mt-6 bg-background rounded-t-3xl shadow-2xl flex flex-col px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-hidden min-h-0"
        >
          <div className="mx-auto w-10 h-1 rounded-full bg-muted mb-3 flex-shrink-0" />

          <h1 className="text-heading-sm font-bold text-foreground flex-shrink-0">Welcome back</h1>
          <p className="text-body-xs text-muted-foreground mt-1 mb-3 flex-shrink-0">
            Sign in to start a scan
          </p>

          <form onSubmit={handleLogin} className="space-y-2.5 flex-1 min-h-0 overflow-y-auto">
            <div className="space-y-1">
              <Label htmlFor="gp-email" className="text-body-xs">Email</Label>
              <Input
                id="gp-email"
                type="email"
                autoComplete="email"
                placeholder="doctor@clinic.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                className="h-10"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="gp-pass" className="text-body-xs">Password</Label>
              <div className="relative">
                <Input
                  id="gp-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <RememberDeviceCheckbox />
            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
              ) : (
                <><LogIn className="mr-2 h-4 w-4" />Sign In</>
              )}
            </Button>


            <div className="text-center text-[12px] text-muted-foreground pt-1">
              New GP?{' '}
              <Link to="/gp-derma/register" className="font-medium text-primary hover:underline">
                Register for 6-month free trial
              </Link>
            </div>
          </form>

          <div className="flex-shrink-0 pt-3">
            <div className="flex items-center justify-center gap-3 text-[10px] text-muted-foreground/80">
              <span className="inline-flex items-center gap-1"><Lock className="w-3 h-3" /> Secure</span>
              <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
              <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> HIPAA</span>
              <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
              <span>DPDP Act</span>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─────────────────────────── DESKTOP ───────────────────────────
  const features = [
    { icon: ShieldCheck, label: 'Skin cancer ABCDE focus', delay: 0.3 },
    { icon: Pill, label: 'Allopathy first-line Rx', delay: 0.45 },
    { icon: Leaf, label: 'Ayurveda formulations', delay: 0.6 },
    { icon: Sparkles, label: 'WhatsApp-ready PDF report', delay: 0.75 },
  ];

  return (
    <div className="min-h-[100dvh] grid grid-cols-1 md:grid-cols-2 bg-background">
      {/* Brand side */}
      <div className="relative hidden md:flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0a] p-8 lg:p-12">
        {/* Emerald decorative orbs */}
        <div className="absolute top-20 left-10 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-48 h-48 bg-emerald-500/15 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/3 w-32 h-32 bg-emerald-500/10 rounded-full blur-xl animate-pulse" style={{ animationDelay: '2s' }} />

        <div className="relative z-10 max-w-lg text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="mb-8 flex flex-col items-center"
          >
            <img
              src={mediknoLogo}
              alt="Medikno"
              className="h-16 w-16 rounded-2xl object-contain bg-white/10 border border-white/15 p-2 backdrop-blur-sm"
            />
            <span className="mt-3 text-[10px] uppercase tracking-[0.3em] text-emerald-400/80">
              GP Dermatoscope
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-heading-lg lg:text-heading-xl font-bold text-white mb-3"
          >
            Skin screening for<br />
            <span className="text-emerald-400">everyday practice.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-body-sm lg:text-body-md text-white/60 mb-8 lg:mb-10 max-w-md mx-auto"
          >
            AI-assisted lesion analysis with dual-system treatment — Allopathy and Ayurveda — and clear referral guidance.
          </motion.p>

          <div className="flex flex-wrap justify-center gap-2 lg:gap-3">
            {features.map((f) => (
              <motion.div
                key={f.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: f.delay }}
                className="flex items-center gap-2 px-3 py-1.5 lg:px-4 lg:py-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 backdrop-blur-sm"
              >
                <f.icon className="w-4 h-4 text-emerald-400" />
                <span className="text-body-xs text-white/80 font-medium">{f.label}</span>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.1 }}
            className="mt-10 flex items-center justify-center gap-1"
          >
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-4 h-4 fill-emerald-400 text-emerald-400" />
            ))}
            <span className="ml-2 text-body-xs text-white/50">Decision-support for GPs</span>
          </motion.div>
        </div>
      </div>

      {/* Form side */}
      <div className="relative flex items-center justify-center p-6 md:p-8 lg:p-12 bg-background">
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="w-full max-w-md mx-auto"
        >

          <div className="bg-card/95 backdrop-blur-sm border border-border/50 rounded-2xl shadow-xl overflow-hidden">
            <div className="p-6 pb-3 text-center">
              <h1 className="text-heading-lg font-bold text-foreground">Welcome back</h1>
              <p className="text-body-sm text-muted-foreground mt-1">Sign in to start a scan</p>
            </div>

            <div className="px-6 pb-5">
              <form onSubmit={handleLogin} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-body-sm">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="doctor@clinic.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-body-sm">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading}
                      className="h-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <RememberDeviceCheckbox />
                <Button type="submit" className="w-full h-10" disabled={loading}>
                  {loading ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
                  ) : (
                    <><LogIn className="mr-2 h-4 w-4" />Sign In</>
                  )}
                </Button>
              </form>


              <p className="mt-4 text-center text-sm text-muted-foreground">
                New GP?{' '}
                <Link to="/gp-derma/register" className="font-medium text-primary hover:underline">
                  Register for 6-month free trial
                </Link>
              </p>
            </div>

            <div className="px-6 py-3 bg-muted/20 border-t border-border/50">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1"><Lock className="w-3 h-3" /> Secure</span>
                  <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> HIPAA</span>
                </div>
                <span>Decision-support only</span>
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-muted-foreground mt-4">
            © 2025 Medikno. Not a substitute for specialist evaluation.
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default GPDermaLogin;
