import { useEffect, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { toast } from 'sonner';


/**
 * Android 13+ (API 33) uses the system photo picker, which needs no permission —
 * Google Play rejects READ_MEDIA_IMAGES/VIDEO, so we no longer declare them.
 * Android 12 and below still ask for storage (READ_EXTERNAL_STORAGE).
 */
async function usesSystemPhotoPicker(): Promise<boolean> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.getPlatform() !== 'android') return false;
    const { Device } = await import('@capacitor/device');
    const info = await Device.getInfo();
    return Number(info.androidSDKVersion ?? 0) >= 33;
  } catch {
    return false;
  }
}

export type PermissionKind = 'camera' | 'photos' | 'microphone' | 'location' | 'notifications';
type PState = 'granted' | 'denied' | 'prompt' | 'unknown';

interface PermissionStatus {
  camera: PState;
  photos: PState;
  microphone: PState;
  location: PState;
  notifications: PState;
  isLoading: boolean;
}

const initialStatus: PermissionStatus = {
  camera: 'unknown',
  photos: 'unknown',
  microphone: 'unknown',
  location: 'unknown',
  notifications: 'unknown',
  isLoading: false,
};

const normalize = (s: string | undefined): PState => {
  switch (s) {
    case 'granted': return 'granted';
    case 'denied': return 'denied';
    case 'prompt':
    case 'prompt-with-rationale':
      return 'prompt';
    default: return 'unknown';
  }
};

// Session-scoped flag so we only auto-request a denied permission once per session
const requestedInSession = new Set<PermissionKind>();

export const usePermissionManager = () => {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>(initialStatus);
  const isNative = Capacitor.isNativePlatform();

  // ---------- Low level check / request per kind ----------
  const checkOne = useCallback(async (kind: PermissionKind): Promise<PState> => {
    if (!isNative) return 'granted';
    try {
      switch (kind) {
        case 'camera': {
          const p = await Camera.checkPermissions();
          return normalize(p.camera);
        }
        case 'photos': {
          if (await usesSystemPhotoPicker()) return 'granted';
          const p = await Camera.checkPermissions();
          return normalize(p.photos);
        }
        case 'location': {
          const p = await Geolocation.checkPermissions();
          return normalize(p.location);
        }
        case 'notifications': {
          const p = await LocalNotifications.checkPermissions();
          return normalize(p.display);
        }
        case 'microphone': {
          // Capacitor has no dedicated permission API for mic; assume prompt until
          // getUserMedia is invoked. The browser/WebView will surface the native prompt.
          return 'prompt';
        }
      }
    } catch (err) {
      console.warn(`[permissions] check ${kind} failed:`, err);
      return 'unknown';
    }
  }, [isNative]);

  const requestOne = useCallback(async (kind: PermissionKind): Promise<PState> => {
    if (!isNative) return 'granted';
    requestedInSession.add(kind);
    try {
      switch (kind) {
        case 'camera': {
          const r = await Camera.requestPermissions({ permissions: ['camera'] });
          return normalize(r.camera);
        }
        case 'photos': {
          if (await usesSystemPhotoPicker()) return 'granted';
          const r = await Camera.requestPermissions({ permissions: ['photos'] });
          return normalize(r.photos);
        }
        case 'location': {
          const r = await Geolocation.requestPermissions({ permissions: ['location'] });
          return normalize(r.location);
        }
        case 'notifications': {
          const local = await LocalNotifications.requestPermissions();
          // Push prompt only on devices where it makes sense; ignore failures
          try { await PushNotifications.requestPermissions(); } catch {}
          return normalize(local.display);
        }
        case 'microphone': {
          // Trigger the native runtime prompt by opening and immediately closing an audio stream.
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(t => t.stop());
            return 'granted';
          } catch (e: any) {
            console.warn('[permissions] mic getUserMedia failed:', e?.name || e);
            return 'denied';
          }
        }
      }
    } catch (err) {
      console.error(`[permissions] request ${kind} failed:`, err);
      return 'unknown';
    }
  }, [isNative]);

  // ---------- Public API ----------
  const openAppSettings = useCallback(async () => {
    if (!isNative) {
      toast.info('Tap the lock icon next to the address bar to allow access.');
      return;
    }
    try {
      if (Capacitor.getPlatform() === 'ios') {
        await Browser.open({ url: 'app-settings:' });
        return;
      }
      const bridge = (window as any).MediknoSettings;
      if (bridge?.openAppSettings) {
        bridge.openAppSettings();
      } else {
        toast.info('Open Settings → Apps → Medikno → Permissions to allow access.');
      }
    } catch (err) {
      console.error('Failed to open settings:', err);
      toast.error('Unable to open settings. Please open them manually.');
    }
  }, [isNative]);

  /**
   * Checks, and if possible asks for, a permission.
   * `silent: true` skips the error toast (for background/optional requests like location).
   */
  const ensurePermissions = useCallback(async (
    kind: PermissionKind = 'camera',
    opts: { silent?: boolean } = {},
  ): Promise<boolean> => {
    if (!isNative) {
      // On web, only camera/mic require gesture-driven getUserMedia — let the call site handle it.
      // Geolocation/notifications also use the browser prompt at the call site.
      return true;
    }

    setPermissionStatus(prev => ({ ...prev, isLoading: true }));

    let state = await checkOne(kind);

    // Always try the OS prompt when not granted. If Android has permanently blocked it
    // ("Don't ask again"), the request resolves to denied instantly with no dialog.
    if (state !== 'granted') {
      state = await requestOne(kind);
    }

    setPermissionStatus(prev => ({ ...prev, [kind]: state, isLoading: false }));

    if (state === 'granted') return true;
    if (opts.silent) return false;

    const labels: Record<PermissionKind, string> = {
      camera: 'Camera',
      photos: 'Photos',
      microphone: 'Microphone',
      location: 'Location',
      notifications: 'Notifications',
    };
    toast.error(`${labels[kind]} access is turned off`, {
      description: 'Allow it in your phone Settings to use this feature.',
      action: { label: 'Open Settings', onClick: () => { openAppSettings(); } },
      duration: 8000,
    });
    return false;
  }, [isNative, checkOne, requestOne, openAppSettings]);

  const requestPermissions = useCallback(async (kind: PermissionKind = 'camera') => {
    const state = await requestOne(kind);
    setPermissionStatus(prev => ({ ...prev, [kind]: state, isLoading: false }));
    return state;
  }, [requestOne]);

  const checkPermissions = useCallback(async (kind?: PermissionKind) => {
    if (!isNative) return { camera: 'granted', photos: 'granted' };
    if (kind) {
      const state = await checkOne(kind);
      setPermissionStatus(prev => ({ ...prev, [kind]: state }));
      return { [kind]: state } as any;
    }
    // Legacy: check camera + photos
    try {
      const p = await Camera.checkPermissions();
      setPermissionStatus(prev => ({
        ...prev,
        camera: normalize(p.camera),
        photos: normalize(p.photos),
      }));
      return p;
    } catch {
      return { camera: 'unknown', photos: 'unknown' };
    }
  }, [isNative, checkOne]);

  // Legacy alias (kept for backward compatibility with older call sites)
  const checkAndRequestPermissions = useCallback(async () => {
    const ok = await ensurePermissions('camera');
    return ok ? { camera: 'granted', photos: 'granted' } : { camera: 'denied', photos: 'denied' };
  }, [ensurePermissions]);

  // Re-check on resume (user might have toggled permissions in Settings)
  useEffect(() => {
    if (!isNative) return;
    let handle: any = null;
    (async () => {
      try {
        handle = await App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) checkPermissions();
        });
      } catch (err) {
        console.error('App state listener failed:', err);
      }
    })();
    return () => { if (handle) handle.remove(); };
  }, [isNative, checkPermissions]);

  return {
    permissionStatus,
    checkPermissions,
    requestPermissions,
    checkAndRequestPermissions,
    ensurePermissions,
    openAppSettings,
    isNative,
  };
};
