/**
 * Unified Audio & Desktop Notification Engine for Medikno
 *
 * Provides:
 * 1. An unlocked, shared AudioContext singleton that avoids browser autoplay bans.
 * 2. Distinct, synthesized melodic sound profiles for:
 *    - WhatsApp Message (Warm dual-tone marimba pop: F#5 740 Hz -> B5 988 Hz, fast decay 160ms)
 *    - Internal Team Chat (Clean modern bell ping: D5 587 Hz -> A5 880 Hz, sustained resonance 380ms)
 *    - Firebase Push Notification (Crisp dual-tone crystal chime: G5 784 Hz -> C6 1046 Hz, 220ms)
 *    - Due Reminders (Bright 3-tone ascending chord: C5 523 Hz -> E5 659 Hz -> G5 784 Hz)
 *    - Urgent Clinical Alerts (Dual-pulse rapid sweep: 880 Hz -> 1046 Hz sawtooth pulse x 2)
 *    - Incoming Calls (Dual-frequency US/UK telephone ring: 440 Hz + 480 Hz)
 * 3. Desktop native push notifications when tabs are inactive or minimized.
 * 4. Interactive sound testing utilities for settings and chat hubs.
 */

let sharedAudioCtx: AudioContext | null = null;
let isAudioUnlocked = false;

const SOUND_STORAGE_KEY = 'medikno_notification_sound_enabled';

export type NotificationSoundType = 'whatsapp' | 'internal' | 'push' | 'reminder' | 'urgent' | 'call';

/**
 * Returns true if notification sound is enabled in user settings.
 */
export function isSoundNotificationEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = localStorage.getItem(SOUND_STORAGE_KEY);
  return stored !== 'false';
}

/**
 * Updates the user's notification sound preference.
 */
export function setSoundNotificationEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
}

/**
 * Gets or creates the shared AudioContext, ensuring it is resumed.
 */
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }

  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Will resume on next user gesture
    });
  }

  return sharedAudioCtx;
}

/**
 * Call on any user gesture (click, keypress, touch) to unlock audio playback.
 */
export function unlockAudio(): void {
  if (isAudioUnlocked) return;
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().then(() => {
        isAudioUnlocked = true;
      }).catch(() => {});
    } else if (ctx && ctx.state === 'running') {
      isAudioUnlocked = true;
    }
  } catch {
    // Ignore
  }
}

// Automatically attach unlock listeners to window if in browser
if (typeof window !== 'undefined') {
  const unlockEvents = ['pointerdown', 'touchstart', 'keydown', 'click'];
  const onUserGesture = () => {
    unlockAudio();
    unlockEvents.forEach((evt) => window.removeEventListener(evt, onUserGesture));
  };
  unlockEvents.forEach((evt) => {
    window.addEventListener(evt, onUserGesture, { passive: true, once: true });
  });
}

/**
 * 1. WhatsApp Message Sound (Warm dual-tone marimba pop)
 * F#5 (739.99 Hz) -> B5 (987.77 Hz), fast decay (160ms)
 * Feels just like WhatsApp's soft, signature notification pop.
 */
export function playWhatsAppMessageSound(): void {
  if (!isSoundNotificationEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Note 1: F#5 (739.99 Hz) - Warm initial tap
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(739.99, now);
    gain1.gain.setValueAtTime(0.22, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.08);

    // Note 2: B5 (987.77 Hz) - Crisp cheerful second pop
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(987.77, now + 0.04);
    gain2.gain.setValueAtTime(0.26, now + 0.04);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.04);
    osc2.stop(now + 0.16);
  } catch (err) {
    console.warn('[AudioNotifications] Failed to play WhatsApp message sound:', err);
  }
}

/**
 * 2. Internal Team Chat Message Sound (Clean modern bell ping)
 * D5 (587.33 Hz) -> A5 (880.00 Hz), sustained resonance (380ms)
 * Crisp Slack/Intercom-style internal chime.
 */
export function playInternalChatMessageSound(): void {
  if (!isSoundNotificationEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Note 1: D5 (587.33 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.20, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.16);

    // Note 2: A5 (880.00 Hz) - Sustained resonant ping
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880.00, now + 0.08);
    gain2.gain.setValueAtTime(0.25, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.38);
  } catch (err) {
    console.warn('[AudioNotifications] Failed to play internal chat sound:', err);
  }
}

/**
 * 3. Firebase Push Notification Sound (Crisp crystal chime)
 * G5 (783.99 Hz) -> C6 (1046.50 Hz), 220ms
 * Distinct, crisp push notification sound for appointment reminders and report ready alerts.
 */
export function playFirebaseNotificationSound(): void {
  if (!isSoundNotificationEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Note 1: G5 (783.99 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(783.99, now);
    gain1.gain.setValueAtTime(0.20, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.12);

    // Note 2: C6 (1046.50 Hz) - Bright crystal top tone
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1046.50, now + 0.06);
    gain2.gain.setValueAtTime(0.24, now + 0.06);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.06);
    osc2.stop(now + 0.22);
  } catch (err) {
    console.warn('[AudioNotifications] Failed to play Firebase push sound:', err);
  }
}

/**
 * 4. Reminder Due Sound (Attention-grabbing 3-tone bright chime)
 * C5 (523.25 Hz) -> E5 (659.25 Hz) -> G5 (783.99 Hz)
 */
export function playReminderDueSound(): void {
  if (!isSoundNotificationEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Note 1: C5 (523.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.22, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.20);

    // Note 2: E5 (659.25 Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(659.25, now + 0.10);
    gain2.gain.setValueAtTime(0.25, now + 0.10);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.10);
    osc2.stop(now + 0.32);

    // Note 3: G5 (783.99 Hz) - Resonant peak chime
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(783.99, now + 0.22);
    gain3.gain.setValueAtTime(0.28, now + 0.22);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(now + 0.22);
    osc3.stop(now + 0.65);
  } catch (err) {
    console.warn('[AudioNotifications] Failed to play reminder sound:', err);
  }
}

/**
 * 5. Urgent / Emergency Alert Sound (Urgent dual-pulse pulse)
 * 880 Hz -> 1046.5 Hz x 2
 */
export function playUrgentAlertSound(): void {
  if (!isSoundNotificationEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const playPulse = (startOffset: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now + startOffset);
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + startOffset + 0.12);
      gain.gain.setValueAtTime(0.24, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + 0.18);
    };

    playPulse(0);
    playPulse(0.22);
  } catch (err) {
    console.warn('[AudioNotifications] Failed to play urgent alert sound:', err);
  }
}

/**
 * 6. Incoming Telephone Ringtone (Dual 440 Hz + 480 Hz cadence)
 */
export function playIncomingCallRingtone(durationSeconds = 1.8): void {
  if (!isSoundNotificationEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(480, now);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSeconds);
    osc2.stop(now + durationSeconds);
  } catch (err) {
    console.warn('[AudioNotifications] Failed to play call ringtone:', err);
  }
}

/**
 * Interactive test sound function for settings pages & sound popovers.
 */
export function testNotificationSound(type: NotificationSoundType = 'whatsapp'): void {
  unlockAudio();
  switch (type) {
    case 'whatsapp':
      playWhatsAppMessageSound();
      break;
    case 'internal':
      playInternalChatMessageSound();
      break;
    case 'push':
      playFirebaseNotificationSound();
      break;
    case 'reminder':
      playReminderDueSound();
      break;
    case 'urgent':
      playUrgentAlertSound();
      break;
    case 'call':
      playIncomingCallRingtone(1.2);
      break;
    default:
      playWhatsAppMessageSound();
  }
}

/**
 * Backward compatibility alias: plays WhatsApp message sound.
 */
export function playIncomingMessageSound(): void {
  playWhatsAppMessageSound();
}

/**
 * Backward compatibility alias: plays Firebase push notification sound.
 */
export function playPushNotificationSound(): void {
  playFirebaseNotificationSound();
}

/**
 * Requests desktop Notification permission from the browser.
 */
export async function requestDesktopNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Triggers a native OS / desktop push notification when tab is inactive.
 */
export function showDesktopNotification(options: {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const notif = new Notification(options.title, {
      body: options.body,
      tag: options.tag || 'medikno-notification',
      icon: '/favicon.ico',
    });

    notif.onclick = () => {
      window.focus();
      options.onClick?.();
      notif.close();
    };
  } catch (err) {
    console.warn('[AudioNotifications] Failed to display native notification:', err);
  }
}
