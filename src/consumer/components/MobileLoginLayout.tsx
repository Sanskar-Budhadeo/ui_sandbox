/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getPortalUrl } from '@/lib/portalUrls';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Loader2, Mail, Phone, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { GoogleIcon } from '@/components/auth/GoogleIcon';
import { useGoogleAuth } from '@/components/auth/useGoogleAuth';
import { OTPAuthFlow } from './OTPAuthFlow';

type Mode = 'phone' | 'email';

export const MobileLoginLayout = () => {
  const { toast } = useToast();
  const { signInWithGoogle, loading: googleLoading } = useGoogleAuth();
  const [mode, setMode] = useState<Mode>('phone');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || password.length < 6) {
      toast({ title: 'Invalid input', description: 'Enter a valid email and a password (6+ chars).', variant: 'destructive' });
      return;
    }
    setEmailLoading(true);
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw error;
        toast({ title: 'Account created!', description: 'Check your email to verify.' });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast({ title: 'Welcome back!' });
      }
    } catch (err: any) {
      toast({ title: 'Authentication Error', description: err.message, variant: 'destructive' });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({
        title: 'Enter your email',
        description: 'Type your email above first, then tap Forgot password.',
        variant: 'destructive',
      });
      return;
    }
    setEmailLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast({
        title: 'Reset link sent',
        description: `Check ${email} for instructions to reset your password.`,
      });
    } catch (err: any) {
      toast({ title: 'Could not send reset link', description: err.message, variant: 'destructive' });
    } finally {
      setEmailLoading(false);
    }
  };
  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0a0a0a] overflow-hidden">
      {/* Top hero — larger to balance the sheet */}
      <div
        className={`relative flex-shrink-0 flex flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] transition-all duration-300 ${
          mode === 'email' ? 'h-[24%] min-h-[150px]' : 'h-[42%] min-h-[260px]'
        }`}
      >
        <div className="absolute top-6 left-8 w-48 h-48 bg-emerald-500/25 rounded-full blur-3xl" />
        <div className="absolute bottom-2 right-6 w-40 h-40 bg-emerald-500/15 rounded-full blur-2xl" />
        <div className="absolute top-1/3 right-1/4 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl" />
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 flex flex-col items-center"
        >
          <MediKnoLogo size={mode === 'email' ? 'sm' : 'md'} animated />
          {mode === 'phone' && (
            <>
              <h2 className="mt-4 text-xl font-semibold text-white text-center leading-tight">
                Your skin, decoded by <span className="text-emerald-400">AI</span>
              </h2>
              <p className="mt-1.5 text-xs text-white/60 text-center max-w-[260px]">
                Personalized analysis, expert-backed care
              </p>
            </>
          )}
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

        {mode === 'email' && (
          <h1 className="text-heading-sm font-bold text-foreground flex-shrink-0 mb-2">
            {isSignUp ? 'Create your account' : 'Sign in with email'}
          </h1>
        )}

        {/* Google + divider — hidden in email mode to save vertical room */}
        {mode === 'phone' && (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={signInWithGoogle}
              disabled={googleLoading}
              className="w-full h-11 font-medium border-2 flex-shrink-0"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <GoogleIcon className="w-4 h-4 mr-2" />
              )}
              Continue with Google
            </Button>
            <div className="relative my-3 flex-shrink-0">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-background px-3 text-body-xs text-muted-foreground">or</span>
              </div>
            </div>
          </>
        )}

        {/* Phone OTP / Email — scrollable internally only as a fallback */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <AnimatePresence mode="wait">
            {mode === 'phone' ? (
              <motion.div
                key="phone"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">
                    {isSignUp ? 'Create account with phone' : 'Sign in with phone'}
                  </h2>
                </div>
                <OTPAuthFlow
                  mode={isSignUp ? 'sign_up' : 'sign_in'}
                  onSwitchMode={(newMode) => setIsSignUp(newMode === 'sign_up')}
                  onSuccess={() => toast({ title: 'Welcome!', description: isSignUp ? 'Account created successfully.' : 'Signed in successfully.' })}
                />
                <button
                  type="button"
                  onClick={() => setIsSignUp((v) => !v)}
                  className="w-full text-center text-body-xs text-muted-foreground mt-3 block hover:text-foreground transition-colors"
                >
                  {isSignUp ? 'Already have an account? Sign in' : 'New to Medikno? Create an account'}
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="email"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleEmailAuth}
                className="space-y-2.5"
              >
                {isSignUp && (
                  <div className="space-y-1">
                    <Label htmlFor="m-name" className="text-body-xs">Full name</Label>
                    <Input
                      id="m-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      className="h-10"
                      required
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label htmlFor="m-email" className="text-body-xs">Email</Label>
                  <Input
                    id="m-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="m-pass" className="text-body-xs">Password</Label>
                  <div className="relative">
                    <Input
                      id="m-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-10 pr-10"
                      minLength={6}
                      required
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
                {!isSignUp && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={emailLoading}
                      className="text-body-xs text-primary font-medium disabled:opacity-50"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
                <Button type="submit" disabled={emailLoading} className="w-full h-11">
                  {emailLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {isSignUp ? 'Create account' : 'Sign in'}
                </Button>
                <button
                  type="button"
                  onClick={() => setIsSignUp((v) => !v)}
                  className="w-full text-center text-body-xs text-muted-foreground"
                >
                  {isSignUp ? 'Already have an account? Sign in' : 'New to Medikno? Create an account'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 pt-3 space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'phone' ? 'email' : 'phone'))}
              className="w-full h-11 rounded-full border border-border bg-muted/40 hover:bg-muted transition-colors flex items-center justify-center gap-2 text-body-xs font-medium text-foreground"
            >
              {mode === 'phone' ? <Mail className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
              {mode === 'phone' ? 'Use email' : 'Use phone'}
            </button>
          </div>
          <p className="text-center text-[10px] text-muted-foreground/70 leading-tight">
            By continuing you agree to our Terms & Privacy Policy
          </p>
        </div>
      </motion.div>
    </div>
  );
};
