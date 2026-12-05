import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { supabase } from '@/integrations/supabase/client';

/**
 * Google Web OAuth Client ID (the "Web application" client from Google Cloud Console).
 * Supabase already uses this ID for its Google provider; the native plugin needs the SAME
 * Web client ID as its `serverClientId` / audience so the ID token verifies on Supabase.
 *
 * Set VITE_GOOGLE_WEB_CLIENT_ID in .env to enable the fully native account picker.
 * When it is missing we fall back to an in-app browser tab (never the external Chrome app),
 * which returns to the app through the `medikno://auth/callback` deep link.
 */
const WEB_CLIENT_ID = (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined) ?? '';

/** Deep link the OS uses to hand the OAuth result back to the installed app. */
export const NATIVE_AUTH_CALLBACK = 'medikno://auth/callback';

/**
 * True while an in-app-browser sign-in promise is waiting for the deep link.
 * The app-level `appUrlOpen` listener in App.tsx must not consume the PKCE code
 * while this is set, otherwise the sign-in flow's own handler fails with
 * "code already used" and shows a false error toast.
 */
let nativeAuthCallbackPending = false;
export function isNativeAuthCallbackPending() {
  return nativeAuthCallbackPending;
}

let initialized = false;
function ensureInit() {
  if (initialized) return;
  GoogleAuth.initialize({
    clientId: WEB_CLIENT_ID,
    scopes: ['email', 'profile'],
    grantOfflineAccess: false,
  });
  initialized = true;
}

/**
 * Completes a PKCE / implicit OAuth callback that arrived on the app's custom scheme.
 * Returns true when a session was established.
 */
export async function completeNativeAuthCallback(rawUrl: string): Promise<boolean> {
  if (!rawUrl.startsWith(NATIVE_AUTH_CALLBACK)) return false;

  // medikno://auth/callback?code=... (PKCE) or #access_token=... (implicit)
  const query = rawUrl.split('?')[1]?.split('#')[0] ?? '';
  const hash = rawUrl.split('#')[1] ?? '';
  const params = new URLSearchParams(query);
  const hashParams = new URLSearchParams(hash);

  const code = params.get('code') || hashParams.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return true;
  }

  const accessToken = hashParams.get('access_token') || params.get('access_token');
  const refreshToken = hashParams.get('refresh_token') || params.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    return true;
  }

  const errDescription =
    params.get('error_description') ||
    hashParams.get('error_description') ||
    params.get('error') ||
    hashParams.get('error');
  if (errDescription) throw new Error(errDescription);
  return false;
}

/**
 * In-app browser OAuth for native builds. Uses a Chrome Custom Tab / SFSafariViewController
 * (not the standalone Chrome app) and closes it as soon as the deep link fires, so the user
 * lands back inside Medikno already signed in.
 */
async function signInWithGoogleViaInAppBrowser(): Promise<{ error?: Error } | undefined> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: NATIVE_AUTH_CALLBACK,
      skipBrowserRedirect: true,
    },
  });
  if (error) return { error };
  if (!data?.url) return { error: new Error('Google sign-in URL was not returned') };

  nativeAuthCallbackPending = true;
  return await new Promise((resolve) => {
    let settled = false;
    const finish = (result: { error?: Error } | undefined) => {
      if (settled) return;
      settled = true;
      nativeAuthCallbackPending = false;
      listener.then((l) => l.remove()).catch(() => undefined);
      resolve(result);
    };

    let browserListener: any = null;

    const listener = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url?.startsWith(NATIVE_AUTH_CALLBACK)) return;
      try {
        await Browser.close().catch(() => undefined);
        const ok = await completeNativeAuthCallback(url);
        finish(ok ? {} : { error: new Error('Google sign-in did not return a session') });
      } catch (e: any) {
        finish({ error: new Error(e?.message || 'Google sign-in failed') });
      }
    });

    Browser.addListener('browserFinished', () => {
      // User closed or dismissed the browser before deep link callback completed
      setTimeout(() => {
        if (!settled) {
          finish({ error: new Error('Google sign-in was cancelled') });
        }
      }, 500);
    }).then((l) => {
      browserListener = l;
    }).catch(() => undefined);

    const cleanup = () => {
      listener.then((l) => l.remove()).catch(() => undefined);
      if (browserListener) browserListener.remove?.();
    };

    listener
      .then(() => Browser.open({ url: data.url, presentationStyle: 'popover' }))
      .catch((e: any) => {
        cleanup();
        finish({ error: new Error(e?.message || 'Could not open Google sign-in') });
      });
  });
}

/**
 * Sign in with Google.
 * - Native + Web client ID configured: native Google account picker + signInWithIdToken.
 * - Native without client ID (or plugin unavailable): in-app browser tab + deep link return.
 * - Web: standard supabase.auth.signInWithOAuth redirect.
 */
export async function signInWithGoogleUniversal(): Promise<{ error?: Error } | undefined> {
  if (Capacitor.isNativePlatform()) {
    if (WEB_CLIENT_ID) {
      try {
        ensureInit();
        const user = await GoogleAuth.signIn();
        const idToken = user?.authentication?.idToken;
        if (idToken) {
          const { error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: idToken,
          });
          if (error) return { error };
          return {};
        }
        console.warn('[nativeGoogleSignIn] no ID token returned, falling back to in-app browser');
      } catch (e) {
        // Plugin missing in the native project, no google-services.json, or user-cancelled
        // configuration errors — fall through to the in-app browser flow.
        console.warn('[nativeGoogleSignIn] native picker unavailable, using in-app browser', e);
      }
    }

    try {
      return await signInWithGoogleViaInAppBrowser();
    } catch (e: any) {
      return { error: new Error(e?.message || 'Native Google sign-in failed') };
    }
  }

  // Web fallback
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
  });
  if (error) return { error };
  return {};
}
