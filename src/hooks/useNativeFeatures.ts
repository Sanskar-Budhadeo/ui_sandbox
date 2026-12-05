
import { useNativeCamera } from './useNativeCamera';
import { useNativeStorage } from './useNativeStorage';
import { useNativeNotifications } from './useNativeNotifications';
import { useNativeShare } from './useNativeShare';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const useNativeFeatures = () => {
  const camera = useNativeCamera();
  const storage = useNativeStorage();
  const notifications = useNativeNotifications();
  const share = useNativeShare();

  const isNative = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();

  // Haptic feedback utilities
  const hapticFeedback = {
    light: () => isNative && Haptics.impact({ style: ImpactStyle.Light }),
    medium: () => isNative && Haptics.impact({ style: ImpactStyle.Medium }),
    heavy: () => isNative && Haptics.impact({ style: ImpactStyle.Heavy }),
    success: () => isNative && Haptics.notification({ type: NotificationType.Success }),
    warning: () => isNative && Haptics.notification({ type: NotificationType.Warning }),
    error: () => isNative && Haptics.notification({ type: NotificationType.Error })
  };

  // Device-specific optimizations
  const deviceFeatures = {
    vibrate: (pattern?: number[]) => {
      if (!isNative && navigator.vibrate) {
        navigator.vibrate(pattern || [100]);
      }
    },
    
    requestWakeLock: async () => {
      if ('wakeLock' in navigator) {
        try {
          return await (navigator as any).wakeLock.request('screen');
        } catch (err) {
          console.log('Wake lock not supported:', err);
        }
      }
      return null;
    },

    getBatteryStatus: async () => {
      if ('getBattery' in navigator) {
        try {
          return await (navigator as any).getBattery();
        } catch (err) {
          console.log('Battery API not supported:', err);
        }
      }
      return null;
    }
  };

  // Offline data management
  const offlineManager = {
    saveAnalysisOffline: async (analysisId: string, data: any) => {
      return await storage.saveData(`analysis_${analysisId}`, {
        ...data,
        savedOffline: true,
        lastSync: null
      });
    },

    getOfflineAnalyses: async () => {
      const keys = await storage.listStoredItems();
      const analysisKeys = keys.filter(key => key.startsWith('analysis_'));
      
      const analyses = [];
      for (const key of analysisKeys) {
        const data = await storage.loadData(key);
        if (data) {
          analyses.push({ id: key.replace('analysis_', ''), ...data });
        }
      }
      
      return analyses;
    },

    syncOfflineData: async () => {
      // This would be implemented to sync with your backend
      console.log('Syncing offline data...');
      // Implementation would depend on your backend API
    }
  };

  return {
    // Core features
    camera,
    storage,
    notifications,
    share,
    
    // Device info
    isNative,
    platform,
    
    // Utilities
    hapticFeedback,
    deviceFeatures,
    offlineManager
  };
};
