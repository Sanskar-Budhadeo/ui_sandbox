import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useToast } from '@/hooks/use-toast';
import { signInWithGoogleUniversal } from '@/lib/auth/nativeGoogleSignIn';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

/**
 * Shared Google sign-in handler used by desktop AuthForm, mobile login, and registration.
 * Supports Firebase Google Authentication when Firebase is configured,
 * as well as Supabase OAuth / native Google account picker on Capacitor.
 */
import { supabase } from '@/integrations/supabase/client';

export const useGoogleAuth = () => {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      // Prefer Firebase Google Popup on Web if Firebase is configured
      if (!Capacitor.isNativePlatform() && isFirebaseConfigured && auth) {
        const provider = new GoogleAuthProvider();
        provider.addScope('profile');
        provider.addScope('email');
        
        const result = await signInWithPopup(auth, provider);
        const idToken = await result.user.getIdToken();

        // Bridge Firebase Google session into Supabase Auth so RLS and app routing trigger
        let sessionError = null;
        if (idToken) {
          const { error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: idToken,
          });
          sessionError = error;
        }

        // If ID token exchange wasn't enabled on Supabase, fallback to Supabase Google OAuth redirect
        if (sessionError) {
          console.warn('[Google Auth] ID token bridge warning, redirecting via Supabase OAuth:', sessionError.message);
          const res = await signInWithGoogleUniversal();
          if (res?.error) throw res.error;
          return;
        }

        toast({
          title: 'Google Sign-in Successful',
          description: `Welcome ${result.user.displayName || result.user.email || ''}!`,
        });
        return { user: result.user };
      }

      // Universal / Supabase OAuth fallback
      const result = await signInWithGoogleUniversal();
      if (result?.error) throw result.error;
    } catch (error: any) {
      console.error('[Google Sign-in Error]:', error);
      toast({
        title: 'Google Sign-in Error',
        description: error?.message ?? 'Failed to sign in with Google',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    signInWithGoogle,
    loading,
    isNative: Capacitor.isNativePlatform(),
  };
};
