
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, Mail, Lock, User, Phone, Zap } from 'lucide-react';
import { GoogleIcon } from './GoogleIcon';
import { Label } from '@/components/ui/label';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { Capacitor } from '@capacitor/core';
import { useGoogleAuth } from './useGoogleAuth';
import { OTPAuthFlow } from '@/consumer/components/OTPAuthFlow';

interface AuthFormProps {
  isSignUp: boolean;
  onToggleMode: () => void;
}

type AuthMethod = 'email' | 'phone-otp';

export const AuthForm = ({ isSignUp, onToggleMode }: AuthFormProps) => {
  const { isMobile } = useMobileDetection();
  const { signInWithGoogle, loading: googleLoading } = useGoogleAuth();
  const [authMethod, setAuthMethod] = useState<AuthMethod>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleForgotPassword = async () => {
    if (!email) {
      toast({ title: "Enter your email", description: "Please enter your email address first", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      toast({ title: "Check your email", description: "Password reset link sent!" });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const errors: string[] = [];
    if (isSignUp && (!fullName || fullName.trim().length < 2)) errors.push("Full name must be at least 2 characters");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Please enter a valid email address");
    if (!password || password.length < 6) errors.push("Password must be at least 6 characters");
    return errors;
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      toast({ title: "Validation Error", description: validationErrors.join(", "), variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: `${window.location.origin}/`, data: { full_name: fullName.trim() } }
        });
        if (error) throw error;
        toast({ title: "Account created!", description: "Check your email to verify your account." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast({ title: "Welcome back!", description: "You have successfully signed in." });
      }
    } catch (error: any) {
      let errorMessage = error.message;
      if (error.message?.includes('User already registered')) errorMessage = "An account with this email already exists.";
      else if (error.message?.includes('Invalid login credentials')) errorMessage = "Invalid email or password.";
      else if (error.message?.includes('Email not confirmed')) errorMessage = "Please confirm your email first.";
      toast({ title: "Authentication Error", description: errorMessage, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Google Sign-in */}
      <Button
        type="button"
        variant="outline"
        className="w-full h-10 font-medium border-2 hover:bg-accent/50 transition-all duration-200"
        onClick={signInWithGoogle}
        disabled={loading || googleLoading}
      >
        {googleLoading ? (
          <div className="flex items-center justify-center">
            <div className="w-4 h-4 border-2 border-foreground border-t-transparent rounded-full animate-spin mr-2" />
            {Capacitor.isNativePlatform() ? 'Opening...' : 'Redirecting...'}
          </div>
        ) : (
          <>
            <GoogleIcon className="w-4 h-4 mr-2" />
            {isSignUp ? 'Sign up with Google' : 'Continue with Google'}
          </>
        )}
      </Button>

      {/* Divider */}
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-body-xs">
          <span className="bg-card px-3 text-muted-foreground">Or</span>
        </div>
      </div>

      {/* Pill-style Auth Method Toggle */}
      <div className="flex items-center justify-center gap-1 p-1 bg-muted/40 rounded-full w-fit mx-auto">
        <button
          type="button"
          onClick={() => setAuthMethod('email')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
            authMethod === 'email'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          Email
        </button>
        <button
          type="button"
          onClick={() => setAuthMethod('phone-otp')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
            authMethod === 'phone-otp'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          Phone
        </button>
      </div>

      {/* OTP Auth Flow */}
      {authMethod === 'phone-otp' && (
        <OTPAuthFlow
          mode={isSignUp ? 'sign_up' : 'sign_in'}
          onSwitchMode={(newMode) => {
            if ((newMode === 'sign_up') !== isSignUp) onToggleMode();
          }}
          onSuccess={() => {
            toast({
              title: "Welcome!",
              description: isSignUp ? "Account created successfully." : "You have successfully signed in.",
            });
          }}
        />
      )}

      {/* Email Auth Form */}
      {authMethod === 'email' && (
        <form onSubmit={handleEmailAuth} className="space-y-3">
          {isSignUp && (
            <div className="space-y-1.5">
              <Label htmlFor="fullName" className="text-body-xs flex items-center gap-1">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  id="fullName"
                  type="text"
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="pl-9 h-10 border-2 focus:border-primary transition-colors"
                  required
                  minLength={2}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-body-xs flex items-center gap-1">
              Email <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9 h-10 border-2 focus:border-primary transition-colors"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-body-xs flex items-center gap-1">
              Password <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 pr-10 h-10 border-2 focus:border-primary transition-colors"
                required
                minLength={6}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0 hover:bg-transparent"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5 text-muted-foreground" /> : <Eye className="h-3.5 w-3.5 text-muted-foreground" />}
              </Button>
            </div>
          </div>

          {/* Forgot Password */}
          {!isSignUp && (
            <div className="text-right">
              <Button
                type="button"
                variant="link"
                className="text-xs text-primary p-0 h-auto"
                onClick={handleForgotPassword}
                disabled={loading}
              >
                Forgot Password?
              </Button>
            </div>
          )}

          <Button type="submit" disabled={loading} className="w-full h-10 font-medium">
            {loading ? (
              <div className="flex items-center justify-center">
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
                {isSignUp ? 'Creating...' : 'Signing In...'}
              </div>
            ) : (
              isSignUp ? 'Create Account' : 'Sign In'
            )}
          </Button>
        </form>
      )}

      {/* Toggle Sign Up/Sign In */}
      <div className="text-center pt-2 border-t border-border/50">
        <p className="text-body-xs text-muted-foreground">
          {isSignUp ? 'Have an account?' : "No account?"}{' '}
          <Button
            type="button"
            variant="link"
            className="p-0 h-auto font-medium text-primary hover:underline text-body-xs"
            onClick={onToggleMode}
          >
            {isSignUp ? 'Sign In' : 'Sign Up'}
          </Button>
        </p>
      </div>
    </div>
  );
};
