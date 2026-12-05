
import { Share, ShareOptions } from '@capacitor/share';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';

export const useNativeShare = () => {
  const shareReport = async (reportData: {
    title: string;
    summary: string;
    url?: string;
  }) => {
    try {
      // Haptic feedback
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
      }

      const shareOptions: ShareOptions = {
        title: reportData.title,
        text: `MediKnow Health Report\n\n${reportData.summary}`,
        url: reportData.url,
        dialogTitle: 'Share your health report'
      };

      if (Capacitor.isNativePlatform()) {
        await Share.share(shareOptions);
      } else {
        // Fallback for web
        if (navigator.share) {
          await navigator.share({
            title: shareOptions.title,
            text: shareOptions.text,
            url: shareOptions.url
          });
        } else {
          // Copy to clipboard as fallback
          await navigator.clipboard.writeText(`${shareOptions.title}\n\n${shareOptions.text}`);
          alert('Report copied to clipboard!');
        }
      }

      return true;
    } catch (error) {
      console.error('Error sharing report:', error);
      return false;
    }
  };

  const shareHealthInsight = async (insight: string, category: string) => {
    const shareData = {
      title: `MediKnow ${category} Insight`,
      summary: insight,
    };

    return await shareReport(shareData);
  };

  return {
    shareReport,
    shareHealthInsight
  };
};
