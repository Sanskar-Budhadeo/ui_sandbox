
import { 
  PushNotifications, 
  Token, 
  PushNotificationSchema, 
  ActionPerformed 
} from '@capacitor/push-notifications';
import { 
  LocalNotifications, 
  ScheduleOptions 
} from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { useState, useEffect } from 'react';

export const useNativeNotifications = () => {
  const [isPermissionGranted, setIsPermissionGranted] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      initializePushNotifications();
      initializeLocalNotifications();
    }
  }, []);

  // Push registration lives in src/lib/push.ts (single owner); this hook only handles local notifications.
  const initializePushNotifications = async () => {
    const perm = await PushNotifications.checkPermissions();
    setIsPermissionGranted(perm.receive === 'granted');
  };

  const initializeLocalNotifications = async () => {
    try {
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display === 'granted') {
        console.log('Local notifications permission granted');
      }
    } catch (error) {
      console.error('Error initializing local notifications:', error);
    }
  };

  const scheduleHealthReminder = async (title: string, body: string, hours: number = 24) => {
    try {
      const scheduleTime = new Date();
      scheduleTime.setHours(scheduleTime.getHours() + hours);

      const options: ScheduleOptions = {
        notifications: [
          {
            title,
            body,
            id: Date.now(),
            schedule: { at: scheduleTime },
            sound: 'beep.wav',
            attachments: undefined,
            actionTypeId: '',
            extra: {
              type: 'health_reminder'
            }
          }
        ]
      };

      await LocalNotifications.schedule(options);
      return true;
    } catch (error) {
      console.error('Error scheduling notification:', error);
      return false;
    }
  };

  const scheduleAnalysisReminder = async (analysisType: string, daysFromNow: number = 7) => {
    const title = `${analysisType} Analysis Reminder`;
    const body = `It's time for your regular ${analysisType.toLowerCase()} analysis. Stay on top of your health!`;
    
    return await scheduleHealthReminder(title, body, daysFromNow * 24);
  };

  const cancelAllNotifications = async () => {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: 0 }] });
      return true;
    } catch (error) {
      console.error('Error canceling notifications:', error);
      return false;
    }
  };

  return {
    isPermissionGranted,
    pushToken,
    scheduleHealthReminder,
    scheduleAnalysisReminder,
    cancelAllNotifications
  };
};
