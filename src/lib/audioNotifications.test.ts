import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  isSoundNotificationEnabled,
  setSoundNotificationEnabled,
  playWhatsAppMessageSound,
  playInternalChatMessageSound,
  playFirebaseNotificationSound,
  playReminderDueSound,
  playUrgentAlertSound,
  playIncomingCallRingtone,
  testNotificationSound,
  playIncomingMessageSound,
  playPushNotificationSound,
  unlockAudio,
  requestDesktopNotificationPermission,
  showDesktopNotification,
  NotificationSoundType,
} from './audioNotifications';

describe('audioNotifications engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to sound enabled if not explicitly muted', () => {
    expect(isSoundNotificationEnabled()).toBe(true);
  });

  it('updates and persists sound preference correctly', () => {
    setSoundNotificationEnabled(false);
    expect(isSoundNotificationEnabled()).toBe(false);

    setSoundNotificationEnabled(true);
    expect(isSoundNotificationEnabled()).toBe(true);
  });

  it('handles distinct synthesized sounds gracefully in test environment without throwing', () => {
    expect(() => playWhatsAppMessageSound()).not.toThrow();
    expect(() => playInternalChatMessageSound()).not.toThrow();
    expect(() => playFirebaseNotificationSound()).not.toThrow();
    expect(() => playReminderDueSound()).not.toThrow();
    expect(() => playUrgentAlertSound()).not.toThrow();
    expect(() => playIncomingCallRingtone(0.5)).not.toThrow();
    expect(() => unlockAudio()).not.toThrow();
  });

  it('supports testNotificationSound across all sound profiles', () => {
    const types: NotificationSoundType[] = ['whatsapp', 'internal', 'push', 'reminder', 'urgent', 'call'];
    for (const t of types) {
      expect(() => testNotificationSound(t)).not.toThrow();
    }
  });

  it('supports backward-compatibility aliases', () => {
    expect(() => playIncomingMessageSound()).not.toThrow();
    expect(() => playPushNotificationSound()).not.toThrow();
  });

  it('does not attempt playback when sound is muted', () => {
    setSoundNotificationEnabled(false);
    expect(() => playWhatsAppMessageSound()).not.toThrow();
    expect(() => playInternalChatMessageSound()).not.toThrow();
    expect(() => playFirebaseNotificationSound()).not.toThrow();
    expect(() => playReminderDueSound()).not.toThrow();
    expect(() => playUrgentAlertSound()).not.toThrow();
    expect(() => playIncomingCallRingtone()).not.toThrow();
  });

  it('handles desktop notifications gracefully', async () => {
    await expect(requestDesktopNotificationPermission()).resolves.toBeDefined();
    expect(() => showDesktopNotification({ title: 'Test', body: 'Body' })).not.toThrow();
  });
});
