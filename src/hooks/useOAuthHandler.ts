import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';

export const useOAuthHandler = () => {
  const [isHandlingOAuth, setIsHandlingOAuth] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handleAppUrlOpen = async (event: { url: string }) => {
      if (!event.url.startsWith('medikno://auth/callback')) return;
      setIsHandlingOAuth(true);
      try {
        await Browser.close().catch(() => {});
        // Shared handler: supports PKCE (?code=) and implicit (#access_token)
        const mod = await import('@/lib/auth/nativeGoogleSignIn');
        if (!mod.isNativeAuthCallbackPending()) {
          await mod.completeNativeAuthCallback(event.url);
        }
      } catch (e) {
        console.error('OAuth callback failed:', e);
      } finally {
        setIsHandlingOAuth(false);
      }
    };

    const sub = App.addListener('appUrlOpen', handleAppUrlOpen);

    return () => {
      // Only remove our own listener — removeAllListeners also killed the global deep-link handler
      sub.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  const handleMobileOAuth = async (provider: 'google') => {
    if (!Capacitor.isNativePlatform()) return null;

    setIsHandlingOAuth(true);
    
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: 'medikno://auth/callback'
        }
      });

      if (error) {
        setIsHandlingOAuth(false);
        return { error };
      }

      if (data.url) {
        await Browser.open({
          url: data.url,
          presentationStyle: 'popover'
        });
      }

      return { data };
    } catch (err) {
      setIsHandlingOAuth(false);
      return { error: err as Error };
    }
  };

  return {
    handleMobileOAuth,
    isHandlingOAuth
  };
};