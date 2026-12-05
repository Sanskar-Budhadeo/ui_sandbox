import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, LogIn, Stethoscope, ArrowLeft, ShieldCheck, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { useTenant } from '@/contexts/TenantContext';

interface Props {
  email: string;
  password: string;
  isLoading: boolean;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onForgotPassword: () => void;
}

export const MobilePortalLoginLayout = ({
  email,
  password,
  isLoading,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onForgotPassword,
}: Props) => {
  const [showPassword, setShowPassword] = useState(false);
  const { tenant } = useTenant();

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0a0a0a] overflow-hidden">
      {/* Hero — bigger to balance the sheet */}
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
          {tenant?.logoUrl ? (
            <img
              src={tenant.logoUrl}
              alt={`${tenant.clinicName} logo`}
              className="h-14 w-auto max-w-[200px] object-contain"
            />
          ) : (
            <MediKnoLogo size="md" animated />
          )}
          <div className="mt-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30">
            <Stethoscope className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-body-xs text-white/80 font-medium">
              {tenant?.clinicName ?? 'Clinic Portal'}
            </span>
          </div>
          <p className="mt-3 text-xs text-white/55 text-center max-w-[260px]">
            For doctors, staff & clinic admins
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
          Sign in to access your clinic dashboard
        </p>

        <form onSubmit={onSubmit} className="space-y-2.5 flex-1 min-h-0 overflow-y-auto">
          <div className="space-y-1">
            <Label htmlFor="p-email" className="text-body-xs">Email</Label>
            <Input
              id="p-email"
              type="email"
              placeholder="you@clinic.com"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              required
              disabled={isLoading}
              className="h-10"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-pass" className="text-body-xs">Password</Label>
            <div className="relative">
              <Input
                id="p-pass"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => onPasswordChange(e.target.value)}
                required
                disabled={isLoading}
                className="h-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onForgotPassword}
              disabled={isLoading}
              className="text-body-xs text-primary font-medium disabled:opacity-50"
            >
              Forgot password?
            </button>
          </div>
          <Button type="submit" className="w-full h-11" disabled={isLoading}>
            {isLoading ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
            ) : (
              <><LogIn className="mr-2 h-4 w-4" />Sign In</>
            )}
          </Button>
        </form>

        {/* Footer */}
        <div className="flex-shrink-0 pt-3 space-y-2">
          <Link
            to="/login"
            className="w-full h-11 rounded-full border border-border bg-muted/40 hover:bg-muted transition-colors flex items-center justify-center gap-2 text-body-xs font-medium text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Patient Login
          </Link>
          <div className="flex items-center justify-center gap-3 text-[10px] text-muted-foreground/80">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Secure
            </span>
            <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> HIPAA
            </span>
            <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
            <span>DPDP Act</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
