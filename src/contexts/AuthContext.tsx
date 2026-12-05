import { disablePush } from '@/lib/push';
import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useLoginEventTracker } from '@/hooks/useLoginEventTracker';
import { clearCachedRole } from '@/lib/deviceSession';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
  signIn: typeof supabase.auth.signInWithPassword;
  signUp: typeof supabase.auth.signUp;
  signInWithPhone: (phone: string, password?: string) => Promise<any>;
  signOut: () => Promise<void>;
  checkProfileCompletion: () => Promise<boolean>;
  validateSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  useLoginEventTracker();
  
  useEffect(() => {
    let mounted = true;
    let initialSessionHandled = false;

    const markInitialized = (nextSession: Session | null) => {
      if (!mounted || initialSessionHandled) return;
      initialSessionHandled = true;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    };

    // Primary path: restore session from storage first
    supabase.auth.getSession()
      .then(({ data: { session }, error }) => {
        if (!mounted) return;
        if (error) setError(error.message);
        markInitialized(session ?? null);
      })
      .catch(() => markInitialized(null));

    // No give-up timer: showing the login screen because restoring the saved
    // login was slow made apps look logged out on every cold start.

    // Subscribe to subsequent auth changes only (no async work inside)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;

        if (event === 'INITIAL_SESSION') {
          markInitialized(nextSession ?? null);
          return;
        }

        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (!initialSessionHandled) {
          initialSessionHandled = true;
          setLoading(false);
        }
        setError(null);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);
  
  const signOut = useCallback(async () => {
    setLoading(true);
    try {
      // Clear all React Query cache to prevent stale user data
      queryClient.clear();
      
      // Clear session storage
      sessionStorage.removeItem('selectedPatient');
      sessionStorage.removeItem('doctorScanContext');
      sessionStorage.removeItem('currentSessionId');
      
      clearCachedRole();
      await disablePush();
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error("Error signing out:", error);
    } finally {
      // Without this the app stayed on a spinner after logging out.
      setUser(null);
      setSession(null);
      setLoading(false);
    }
  }, [queryClient]);
  
  const signInWithPhone = useCallback(async (phone: string, password?: string) => {
    if (password) {
      return await supabase.auth.signInWithPassword({ phone, password });
    } else {
      return await supabase.auth.signInWithOtp({ phone });
    }
  }, []);

  const checkProfileCompletion = useCallback(async () => {
    if (!user) return false;
    
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('profile_completed')
        .eq('id', user.id)
        .single();
      
      if (error) {
        console.error('Error checking profile completion:', error);
        return false;
      }
      
      return profile?.profile_completed || false;
    } catch (error) {
      console.error('Error checking profile completion:', error);
      return false;
    }
  }, [user]);

  const validateSession = useCallback(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('Session validation error:', error);
        setError(error.message);
        return false;
      }

      if (!session) {
        return false;
      }

      return true;
    } catch (error) {
      console.error('Session validation failed:', error);
      setError(error instanceof Error ? error.message : 'Session validation failed');
      return false;
    }
  }, []);

  const value = useMemo(() => ({
    user,
    session,
    loading,
    error,
    signIn: supabase.auth.signInWithPassword,
    signUp: supabase.auth.signUp,
    signInWithPhone,
    signOut,
    checkProfileCompletion,
    validateSession,
  }), [user, session, loading, error, signInWithPhone, signOut, checkProfileCompletion, validateSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
