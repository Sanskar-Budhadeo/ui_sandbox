import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { getToken, onMessage } from 'firebase/messaging';
import { supabase } from '@/integrations/supabase/client';
import { getFirebaseMessaging, firebaseConfig, vapidKey, isFirebaseConfigured } from '@/lib/firebase';

export type PushStatus =
  | 'registered'
  | 'denied'
  | 'unsupported'
  | 'open-in-new-tab'
  | 'not-configured'
  | 'error';

type ForegroundHandler = (n: { title: string; body: string; path?: string }) => void;
type TapHandler = (path: string) => void;

const TOKEN_KEY = 'medikno_push_token';
let nativeListenersReady = false;
let webListenerReady = false;
let foregroundHandler: ForegroundHandler | null = null;
let tapHandler: TapHandler | null = null;
let pendingTapPath: string | null = null;

export const setPushHandlers = (fg: ForegroundHandler | null, tap: TapHandler | null) => {
  foregroundHandler = fg;
  tapHandler = tap;
  if (tap && pendingTapPath) {
    tap(pendingTapPath);
    pendingTapPath = null;
  }
};

const handleTap = (path?: string) => {
  if (!path || !path.startsWith('/')) return;
  if (tapHandler) tapHandler(path);
  else pendingTapPath = path;
};

async function saveToken(token: string, deviceType: 'web' | 'android' | 'ios') {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from('user_notification_tokens').upsert(
    { user_id: user.id, fcm_token: token, device_type: deviceType, is_active: true, updated_at: new Date().toISOString() },
    { onConflict: 'user_id, fcm_token' }
  );
  if (error) console.error('[Push] Failed to save device', error);
  else localStorage.setItem(TOKEN_KEY, token);
}

/** Native listeners must be attached BEFORE register() so the token event is never missed. */
function ensureNativeListeners() {
  if (nativeListenersReady) return;
  nativeListenersReady = true;
  PushNotifications.addListener('registration', (t) => {
    saveToken(t.value, Capacitor.getPlatform() as 'android' | 'ios');
  });
  PushNotifications.addListener('registrationError', (err) => {
    console.error('[Push] Native registration error', JSON.stringify(err));
  });
  PushNotifications.addListener('pushNotificationReceived', (n) => {
    foregroundHandler?.({ title: n.title || 'Medikno', body: n.body || '', path: (n.data as any)?.path });
  });
  PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
    handleTap((a.notification.data as any)?.path);
  });
}

export function getPushPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (Capacitor.isNativePlatform()) return 'default';
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

/**
 * Turn on push. `prompt=false` only re-registers if permission was already granted
 * (used silently on app start to keep the device record fresh).
 */
export async function enablePush(prompt = true): Promise<PushStatus> {
  try {
    if (Capacitor.isNativePlatform()) {
      ensureNativeListeners();
      let perm = await PushNotifications.checkPermissions();
      if (perm.receive !== 'granted' && prompt) perm = await PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') return 'denied';
      await PushNotifications.register();
      return 'registered';
    }

    if (!isFirebaseConfigured || !vapidKey) return 'not-configured';
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
    const messaging = await getFirebaseMessaging();
    if (!messaging) return 'unsupported';

    let permission = Notification.permission;
    if (permission !== 'granted') {
      if (!prompt) return permission === 'denied' ? 'denied' : 'unsupported';
      // Browsers silently block the prompt inside the preview's embedded frame.
      if (window.top !== window.self) return 'open-in-new-tab';
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') return 'denied';

    const cfg: Record<string, string> = { ...(firebaseConfig as Record<string, string>) };
    if (!cfg.messagingSenderId && cfg.appId) cfg.messagingSenderId = cfg.appId.split(':')[1] || '';
    const swRegistration = await navigator.serviceWorker.register(
      `/firebase-messaging-sw.js?${new URLSearchParams(cfg).toString()}`
    );
    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: swRegistration });
    if (!token) return 'denied';
    await saveToken(token, 'web');

    if (!webListenerReady) {
      webListenerReady = true;
      onMessage(messaging, (p) => {
        foregroundHandler?.({
          title: p.notification?.title || p.data?.title || 'Medikno',
          body: p.notification?.body || p.data?.body || '',
          path: p.data?.path,
        });
      });
    }
    return 'registered';
  } catch (e) {
    console.error('[Push] enable failed', e);
    return 'error';
  }
}

/** Mark this device inactive (call before sign-out or when the user switches notifications off). */
export async function disablePush() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  try {
    await supabase.from('user_notification_tokens').update({ is_active: false }).eq('fcm_token', token);
  } catch (e) {
    console.error('[Push] disable failed', e);
  }
  localStorage.removeItem(TOKEN_KEY);
}

export const isPushEnabledOnThisDevice = () => Boolean(localStorage.getItem(TOKEN_KEY));

export const pushStatusMessage: Record<PushStatus, { title: string; description: string }> = {
  registered: { title: 'Notifications on', description: 'You will get appointment and report updates on this device.' },
  denied: { title: 'Notifications blocked', description: 'Allow notifications for Medikno in your browser or phone settings, then try again.' },
  unsupported: { title: 'Not supported', description: 'This browser cannot receive notifications. Try Chrome or the Medikno app.' },
  'open-in-new-tab': { title: 'Open the app in its own tab', description: 'Notifications can’t be turned on inside the preview. Open the app in a new tab or use the published site.' },
  'not-configured': { title: 'Notifications not set up', description: 'Notification settings are missing for this app. Please contact support.' },
  error: { title: 'Something went wrong', description: 'Could not turn on notifications. Please try again.' },
};
