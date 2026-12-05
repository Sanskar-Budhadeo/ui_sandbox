import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Capacitor } from '@capacitor/core';
import { enablePush, pushStatusMessage } from '@/lib/push';

export const useFirebaseNotifications = () => {
  const [token, setToken] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const { toast } = useToast();

  useEffect(() => {
    // Check if web notifications are supported
    if (!Capacitor.isNativePlatform() && 'Notification' in window && 'serviceWorker' in navigator) {
      setIsSupported(true);
      setPermission(Notification.permission);
    } else if (Capacitor.isNativePlatform()) {
      setIsSupported(true);
    }
  }, []);

  const saveToken = useCallback(async (fcmToken: string, deviceType: 'web' | 'android' | 'ios') => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('user_notification_tokens')
        .upsert(
          {
            user_id: user.id,
            fcm_token: fcmToken,
            device_type: deviceType,
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id, fcm_token' }
        );

      if (error) {
        console.error('[Notifications] Error saving token to DB:', error);
      } else {
        setToken(fcmToken);
        console.log('[Notifications] Token saved successfully for user:', user.id);
      }
    } catch (error) {
      console.error('[Notifications] Error saving FCM token:', error);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    const status = await enablePush(true);
    const msg = pushStatusMessage[status];
    toast({ ...msg, variant: status === 'registered' ? 'default' : 'destructive' });
    if (typeof Notification !== 'undefined') setPermission(Notification.permission);
    return status === 'registered';
  }, [toast]);

  const updatePreferences = async (preferences: {
    whatsapp_enabled?: boolean;
    push_enabled?: boolean;
    email_enabled?: boolean;
    reminder_hours_before?: number;
  }) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('user_notification_preferences')
        .upsert({
          user_id: user.id,
          ...preferences,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      toast({
        title: 'Preferences Saved',
        description: 'Your notification settings have been updated.',
      });
    } catch (error) {
      console.error('Error updating preferences:', error);
      toast({
        title: 'Error',
        description: 'Failed to update notification preferences.',
        variant: 'destructive',
      });
    }
  };

  return {
    isSupported,
    permission,
    token,
    requestPermission,
    saveToken,
    updatePreferences,
  };
};
