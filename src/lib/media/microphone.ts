import { toast } from 'sonner';

/**
 * Shared microphone access helper for every voice feature (dictation, scribe,
 * voice prescription, wake word).
 *
 * Why this exists: browser SpeechRecognition fails silently with a bare
 * "not-allowed" when the page runs inside an iframe that was not granted
 * microphone permission (the Lovable preview frame), or when the user blocked
 * the mic for the site. Users only saw an opaque "Permission denied" toast.
 * This helper asks for the mic explicitly and explains what to do next.
 */

export function isInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function isSecureMicContext(): boolean {
  if (typeof window === 'undefined') return false;
  return window.isSecureContext || window.location.hostname === 'localhost';
}

export interface MicrophoneAccessResult {
  ok: boolean;
  reason?: 'unsupported' | 'insecure' | 'denied' | 'no-device' | 'in-use' | 'unknown';
  message?: string;
}

/**
 * Asks the browser for microphone access and immediately releases the stream.
 * Shows a single, actionable toast when it fails (unless `silent`).
 */
export async function ensureMicrophoneAccess(
  options: { silent?: boolean } = {},
): Promise<MicrophoneAccessResult> {
  const fail = (reason: MicrophoneAccessResult['reason'], message: string, hint?: string) => {
    if (!options.silent) toast.error(message, hint ? { description: hint } : undefined);
    return { ok: false, reason, message };
  };

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return fail(
      'unsupported',
      'Voice input is not supported in this browser',
      'Please use Google Chrome or Microsoft Edge on desktop.',
    );
  }

  if (!isSecureMicContext()) {
    return fail(
      'insecure',
      'Voice input needs a secure (https) connection',
      'Open the portal over https and try again.',
    );
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true };
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name || '';

    if (name === 'NotAllowedError' || name === 'SecurityError') {
      if (isInsideIframe()) {
        return fail(
          'denied',
          'Microphone blocked in this preview window',
          'Open the portal in its own browser tab, then allow the microphone when asked.',
        );
      }
      return fail(
        'denied',
        'Microphone access is blocked',
        'Click the padlock in the address bar, set Microphone to Allow, then reload the page.',
      );
    }

    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      return fail('no-device', 'No microphone found', 'Connect a microphone or headset and try again.');
    }

    if (name === 'NotReadableError' || name === 'AbortError') {
      return fail(
        'in-use',
        'Microphone is being used by another app',
        'Close other calls or recording apps and try again.',
      );
    }

    return fail('unknown', 'Could not start the microphone', 'Please try again.');
  }
}

/** Human-friendly message for a SpeechRecognition `onerror` event. */
export function describeSpeechRecognitionError(error: string): { message: string; hint?: string } | null {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return isInsideIframe()
        ? {
            message: 'Microphone blocked in this preview window',
            hint: 'Open the portal in its own browser tab, then allow the microphone when asked.',
          }
        : {
            message: 'Microphone access is blocked',
            hint: 'Click the padlock in the address bar, set Microphone to Allow, then reload.',
          };
    case 'audio-capture':
      return { message: 'No microphone found', hint: 'Connect a microphone or headset and try again.' };
    case 'network':
      return { message: 'Voice service unreachable', hint: 'Check the internet connection and try again.' };
    case 'no-speech':
    case 'aborted':
      return null; // normal, silent
    default:
      return null;
  }
}
