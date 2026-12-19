/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Calendar,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Receipt,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { RememberDeviceCheckbox } from '@/components/auth/RememberDeviceCheckbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTenant } from '@/contexts/TenantContext';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { supabase } from '@/integrations/supabase/client';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { STAFF_LANDING_ROUTE } from '../lib/staffLanding';

interface StaffHighlight {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}

const STAFF_HIGHLIGHTS: StaffHighlight[] = [
  {
    icon: Users,
    title: 'Front Desk & Queue',
    subtitle: '1-tap arrivals, tokens & walk-ins',
  },
  {
    icon: Calendar,
    title: 'Booking Calendar',
    subtitle: 'Multi-provider slots & rooms',
  },
  {
    icon: Activity,
    title: 'Vitals & Case Sheets',
    subtitle: 'Pre-visit intake & room prep',
  },
  {
    icon: Receipt,
    title: 'Billing & Register',
    subtitle: 'Checkout, wallet & shift audit',
  },
];

interface StaffLoginFormBodyProps {
  idPrefix: string;
  email: string;
  password: string;
  showPassword: boolean;
  error: string;
  loading: boolean;
  resetting: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onTogglePassword: () => void;
  onForgotPassword: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/** Shared Emerald Noir credential form with >=48px touch targets on every control. */
const StaffLoginFormBody: React.FC<StaffLoginFormBodyProps> = ({
  idPrefix,
  email,
  password,
  showPassword,
  error,
  loading,
  resetting,
  onEmailChange,
  onPasswordChange,
  onTogglePassword,
  onForgotPassword,
  onSubmit,
}) => {
  const emailId = `${idPrefix}-email`;
  const passwordId = `${idPrefix}-password`;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl border-destructive/30 bg-destructive/10">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-xs sm:text-sm">{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={emailId} className="text-sm font-medium text-foreground">
          Work Email
        </Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={emailId}
            type="email"
            autoComplete="email"
            placeholder="staff@clinic.com"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
            disabled={loading}
            className="min-h-[48px] h-12 rounded-xl border-border/80 bg-background pl-10 pr-4 text-sm focus-visible:border-emerald-500 focus-visible:ring-emerald-500/25"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={passwordId} className="text-sm font-medium text-foreground">
          Password
        </Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={passwordId}
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            required
            disabled={loading}
            className="min-h-[48px] h-12 rounded-xl border-border/80 bg-background pl-10 pr-12 text-sm focus-visible:border-emerald-500 focus-visible:ring-emerald-500/25"
          />
          <button
            type="button"
            onClick={onTogglePassword}
            disabled={loading}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-0 top-1/2 flex min-h-[48px] min-w-[48px] -translate-y-1/2 items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <RememberDeviceCheckbox className="min-h-[48px] text-xs whitespace-nowrap [&_button]:md:min-h-[18px] [&_button]:md:min-w-[18px] [&_button]:min-h-[20px] [&_button]:min-w-[20px]" />
        <button
          type="button"
          onClick={onForgotPassword}
          disabled={loading || resetting}
          className="inline-flex min-h-[48px] shrink-0 items-center whitespace-nowrap rounded-lg px-2 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/10 hover:text-emerald-800 disabled:opacity-50 dark:text-emerald-400 dark:hover:text-emerald-300"
        >
          {resetting ? 'Sending reset link...' : 'Forgot password?'}
        </button>
      </div>

      <Button
        type="submit"
        disabled={loading}
        className="min-h-[48px] h-12 w-full rounded-xl bg-[#0a0a0a] text-sm font-semibold text-white shadow-md transition-colors hover:bg-emerald-700 focus-visible:ring-emerald-500"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-400" />
            Signing in...
          </>
        ) : (
          <>
            <LogIn className="mr-2 h-4 w-4 text-emerald-400" />
            Sign In to Workstation
          </>
        )}
      </Button>
    </form>
  );
};

/** Branded clinic or MediKno mark inside an Emerald Noir glass tile. */
const StaffBrandEmblem: React.FC<{ logoUrl?: string | null; clinicName?: string | null; compact?: boolean }> = ({
  logoUrl,
  clinicName,
  compact = false,
}) => (
  <div
    className={`flex items-center justify-center rounded-2xl border border-emerald-500/30 bg-white/10 backdrop-blur-sm ${
      compact ? 'h-11 w-11 p-1.5' : 'h-14 w-14 p-2'
    }`}
  >
    <img
      src={logoUrl || MEDIKNO_LOGO_URL}
      alt={clinicName ? `${clinicName} logo` : 'MediKno'}
      className="h-full w-full object-contain"
      onError={(e) => {
        const img = e.currentTarget;
        if (!img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = '1';
          img.src = '/placeholder.svg';
        }
      }}
    />
  </div>
);

/**
 * Staff Portal Login screen (`STF-001` — `/staff/login`).
 * Emerald Noir responsive layout across desktop, tablet, and mobile with >=48px touch targets.
 */
export const StaffLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useStaffAuth();
  const { tenant } = useTenant();
  const { isMobile } = useMobileDetection();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || STAFF_LANDING_ROUTE;
  const clinicTitle = tenant?.clinicName || 'MediKno';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { user } = await login(email, password);

      const userType = user?.user_metadata?.user_type;
      if (userType !== 'branch_staff') {
        setError('Invalid credentials. This login is for staff members only.');
        setLoading(false);
        return;
      }

      toast.success('Logged in successfully');
      navigate(from, { replace: true });
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err?.message || 'Invalid email or password');
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      toast.info('Enter your work email address first to receive a reset link.');
      return;
    }
    setResetting(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
      toast.success('Password reset link sent to your email.');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to send password reset email.');
    } finally {
      setResetting(false);
    }
  };

  const sharedFormProps: Omit<StaffLoginFormBodyProps, 'idPrefix'> = {
    email,
    password,
    showPassword,
    error,
    loading,
    resetting,
    onEmailChange: setEmail,
    onPasswordChange: setPassword,
    onTogglePassword: () => setShowPassword((prev) => !prev),
    onForgotPassword: handleForgotPassword,
    onSubmit: handleSubmit,
  };

  if (isMobile) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col bg-[#0a0a0a] text-foreground">
        <header className="relative flex-shrink-0 overflow-hidden px-5 pb-7 pt-4">
          <div className="pointer-events-none absolute -left-8 -top-10 h-44 w-44 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-10 right-0 h-36 w-36 rounded-full bg-emerald-500/15 blur-2xl" />

          <div className="relative z-10 flex flex-col items-center text-center">
            <StaffBrandEmblem logoUrl={tenant?.logoUrl} clinicName={tenant?.clinicName} compact />
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1">
              <UserCog className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                Staff Operations
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-white">
              {clinicTitle} <span className="text-emerald-400">Staff Login</span>
            </h1>
            <p className="mt-1 max-w-[280px] text-xs text-white/65">
              Front desk, nursing, lab, pharmacy, and billing access
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {STAFF_HIGHLIGHTS.slice(0, 2).map((item) => (
                <span
                  key={item.title}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/80"
                >
                  <item.icon className="h-3 w-3 text-emerald-400" />
                  {item.title}
                </span>
              ))}
            </div>
          </div>
        </header>

        <main className="relative z-10 -mt-4 flex flex-1 flex-col rounded-t-3xl bg-background px-5 pb-4 pt-3 shadow-2xl">
          <div className="mx-auto mb-2.5 h-1 w-10 flex-shrink-0 rounded-full bg-muted" />
          <div className="mb-3">
            <h2 className="text-lg font-bold text-foreground">Welcome back</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Sign in with your branch staff credentials
            </p>
          </div>

          <StaffLoginFormBody idPrefix="staff-mobile" {...sharedFormProps} />

          <div className="mt-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs text-muted-foreground">
            Staff member access only. Contact your clinic administrator for role or PIN support.
          </div>

          <div className="mt-auto space-y-2 pt-3">
            <Link
              to="/portal-login"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-muted/40 px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
            >
              <span>All Portals Login</span>
              <ArrowRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </Link>
            <div className="flex items-center justify-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                Secure
              </span>
              <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                HIPAA &amp; DPDP
              </span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full bg-background text-foreground grid grid-cols-1 lg:grid-cols-2">
        {/* Emerald Noir Hero Panel (Top banner on tablet, full-height left column on desktop) */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#0a0a0a] px-7 py-5 lg:px-12 lg:py-12">
          <div className="pointer-events-none absolute -left-12 top-12 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 right-8 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <StaffBrandEmblem logoUrl={tenant?.logoUrl} clinicName={tenant?.clinicName} compact />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-emerald-400">
                  Staff Portal · Operations
                </p>
                <p className="text-sm font-semibold text-white">{clinicTitle}</p>
              </div>
            </div>
            <Badge className="border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15">
              Touch Optimized
            </Badge>
          </div>

          <div className="relative z-10 my-4 lg:my-auto lg:py-8">
            <h1 className="text-2xl font-bold tracking-tight text-white lg:text-3xl xl:text-4xl">
              Front Desk &amp; <span className="text-emerald-400">Clinical Operations</span>
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/65 lg:mt-3 lg:text-base">
              Coordinate patient arrivals, appointments, pre-visit vitals, case sheet prep, and branch billing from one fast Emerald Noir workstation.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 lg:mt-6 lg:gap-3 max-w-xl">
              {STAFF_HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-emerald-500/20 bg-white/[0.04] p-2.5 lg:p-3.5 backdrop-blur-sm transition-colors hover:border-emerald-500/40"
                >
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 lg:h-8 lg:w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10">
                      <item.icon className="h-3.5 w-3.5 lg:h-4 lg:w-4 text-emerald-400" />
                    </div>
                    <p className="text-xs font-semibold text-white sm:text-sm">{item.title}</p>
                  </div>
                  <p className="mt-1 hidden text-[11px] text-white/60 lg:block sm:text-xs">{item.subtitle}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 hidden items-center gap-4 border-t border-white/10 pt-5 text-xs text-white/55 lg:flex">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Branch-Scoped Access
            </span>
            <span className="h-1 w-1 rounded-full bg-white/25" />
            <span>48px+ Tablet Touch Controls</span>
            <span className="h-1 w-1 rounded-full bg-white/25" />
            <span>Audit Logged</span>
          </div>
        </section>

        {/* Auth Card Panel */}
        <main className="flex flex-col items-center justify-center bg-muted/25 px-6 py-5 lg:px-12 lg:py-8">
          <div className="w-full max-w-md lg:max-w-[440px]">
            <Card
              padding="none"
              className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xl"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-emerald-600" />

              <div className="border-b border-border/60 px-6 pb-4 pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-[#0a0a0a]">
                      <UserCog className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-foreground">
                        Staff Sign In
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Sign in to access your staff dashboard
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="shrink-0 border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    Branch Staff
                  </Badge>
                </div>
              </div>

              <CardContent className="p-6 space-y-5">
                <StaffLoginFormBody idPrefix="staff-desktop" {...sharedFormProps} />

                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5 text-xs text-muted-foreground">
                  Staff member access only. Contact your clinic administrator if you need access or a password reset.
                </div>
              </CardContent>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-6 py-2.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Secure
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    HIPAA
                  </span>
                </div>
                <Link
                  to="/portal-login"
                  className="inline-flex min-h-[48px] items-center gap-1 rounded-lg px-2 font-medium text-emerald-700 transition-colors hover:bg-emerald-500/10 hover:text-emerald-800 dark:text-emerald-400"
                >
                  <span>Portal Login</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>

            <div className="mt-4 flex items-center justify-between px-1 text-xs text-muted-foreground">
              <span>© {new Date().getFullYear()} {clinicTitle}</span>
              <Link
                to="/login"
                className="inline-flex min-h-[48px] items-center rounded-lg px-2 font-medium text-foreground/80 transition-colors hover:text-emerald-700 dark:hover:text-emerald-400"
              >
                Patient Login →
              </Link>
            </div>
          </div>
        </main>
    </div>
  );
};

export default StaffLogin;
