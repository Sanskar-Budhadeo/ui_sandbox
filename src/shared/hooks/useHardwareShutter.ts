import { useEffect, useRef } from 'react';

/**
 * Fires the provided handler when the user presses a hardware shutter button:
 * - Bluetooth selfie-stick / remote (typically KEYCODE_VOLUME_UP/DOWN or media keys)
 *   forwarded from native Android/iOS via the `medikno:hardware-shutter` window event.
 * - Web fallback: `AudioVolumeUp` / `AudioVolumeDown` keydown (where the browser exposes it).
 *
 * While mounted this sets `window.__mediknoShutterActive = true` so the native
 * layer knows to consume the volume key instead of changing media volume.
 *
 * Debounced at 300ms so a single physical press never captures twice.
 */
export function useHardwareShutter(
  onShutter: () => void,
  options: { enabled?: boolean; debounceMs?: number } = {},
) {
  const { enabled = true, debounceMs = 300 } = options;
  const handlerRef = useRef(onShutter);
  handlerRef.current = onShutter;

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined') return;

    // Flag read by native MainActivity / iOS plugin.
    (window as any).__mediknoShutterActive = true;
    try {
      (window as any).MediknoShutter?.setActive?.(true);
    } catch { /* not on native */ }


    let lastFire = 0;
    const fire = () => {
      const now = Date.now();
      if (now - lastFire < debounceMs) return;
      lastFire = now;
      try {
        handlerRef.current();
      } catch (err) {
        console.error('[useHardwareShutter] handler threw', err);
      }
    };

    const onNativeEvent = () => fire();
    const onKeyDown = (e: KeyboardEvent) => {
      // Some Android WebViews expose these; most do not, so this is a best-effort fallback.
      if (e.key === 'AudioVolumeUp' || e.key === 'AudioVolumeDown' || e.key === 'MediaPlayPause') {
        e.preventDefault();
        fire();
      }
    };

    window.addEventListener('medikno:hardware-shutter', onNativeEvent);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      (window as any).__mediknoShutterActive = false;
      try {
        (window as any).MediknoShutter?.setActive?.(false);
      } catch { /* not on native */ }
      window.removeEventListener('medikno:hardware-shutter', onNativeEvent);
      window.removeEventListener('keydown', onKeyDown);
    };

  }, [enabled, debounceMs]);
}

export default useHardwareShutter;
