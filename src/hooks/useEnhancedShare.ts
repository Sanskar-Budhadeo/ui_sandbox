import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import html2canvas from 'html2canvas';

interface ShareWithFilesOptions {
  title: string;
  text: string;
  url?: string;
  imageUrl?: string;
  reportElementId?: string;
}

export const useEnhancedShare = () => {
  const [isSharing, setIsSharing] = useState(false);

  // Convert image URL to File object
  const urlToFile = async (url: string, filename: string): Promise<File | null> => {
    try {
      const response = await fetch(url, { mode: 'cors' });
      const blob = await response.blob();
      const type = blob.type || 'image/jpeg';
      return new File([blob], filename, { type });
    } catch (error) {
      console.error('Failed to convert URL to file:', error);
      return null;
    }
  };

  // Capture element as image
  const captureElementAsImage = async (elementId: string): Promise<File | null> => {
    const element = document.getElementById(elementId);
    if (!element) {
      console.warn(`Element with id "${elementId}" not found`);
      return null;
    }
    
    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
      });
      
      return new Promise((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(new File([blob], 'health-report.png', { type: 'image/png' }));
          } else {
            resolve(null);
          }
        }, 'image/png', 0.95);
      });
    } catch (error) {
      console.error('Failed to capture element:', error);
      return null;
    }
  };

  const shareWithFiles = async (options: ShareWithFilesOptions): Promise<boolean> => {
    const { title, text, url, imageUrl, reportElementId } = options;
    
    setIsSharing(true);
    
    try {
      // Haptic feedback on native
      if (Capacitor.isNativePlatform()) {
        try {
          await Haptics.impact({ style: ImpactStyle.Light });
        } catch (e) {
          // Haptics may not be available
        }
      }

      // Collect files for sharing
      const files: File[] = [];
      
      // Add report screenshot if element ID provided (prioritize this)
      if (reportElementId) {
        const reportImage = await captureElementAsImage(reportElementId);
        if (reportImage) files.push(reportImage);
      }
      
      // Add product image if available
      if (imageUrl) {
        const imageFile = await urlToFile(imageUrl, 'product-image.jpg');
        if (imageFile) files.push(imageFile);
      }
      
      // For native platforms, use Capacitor Share
      if (Capacitor.isNativePlatform()) {
        try {
          await Share.share({
            title,
            text: `${title}\n\n${text}`,
            url,
            dialogTitle: 'Share your health report'
          });
          return true;
        } catch (error) {
          const err = error as Error;
          if (err.message?.includes('canceled') || err.message?.includes('cancelled')) {
            return false; // User cancelled
          }
          console.error('Native share failed:', error);
          return false;
        }
      }
      
      // Web Share API with files
      if (files.length > 0 && navigator.canShare && navigator.canShare({ files })) {
        try {
          await navigator.share({
            title,
            text,
            url,
            files
          });
          return true;
        } catch (error) {
          if ((error as Error).name === 'AbortError') {
            return false; // User cancelled
          }
          console.error('Web share with files failed, trying text-only:', error);
        }
      }
      
      // Fallback: text-only share
      if (navigator.share) {
        try {
          await navigator.share({ title, text, url });
          return true;
        } catch (error) {
          if ((error as Error).name === 'AbortError') {
            return false; // User cancelled
          }
          console.error('Text share failed:', error);
        }
      }
      
      // Final fallback: clipboard
      try {
        const shareText = `${title}\n\n${text}${url ? `\n\n${url}` : ''}`;
        await navigator.clipboard.writeText(shareText);
        return true;
      } catch (error) {
        console.error('Clipboard fallback failed:', error);
        return false;
      }
    } finally {
      setIsSharing(false);
    }
  };

  return { shareWithFiles, isSharing };
};
