
import { Camera, CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import { usePermissionManager } from './usePermissionManager';

export const useNativeCamera = () => {
  const [isCapturing, setIsCapturing] = useState(false);
  const { ensurePermissions } = usePermissionManager();

  const capturePhoto = async (quality: number = 90): Promise<string | null> => {
    try {
      setIsCapturing(true);
      
      // Camera capture only needs CAMERA permission — do not gate on photos.
      const hasPermission = await ensurePermissions('camera');
      if (!hasPermission) {
        return null;
      }
      
      // Haptic feedback for better UX
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
      }

      const image: Photo = await Camera.getPhoto({
        quality,
        allowEditing: false,
        resultType: CameraResultType.Uri,
        source: CameraSource.Camera, // Camera only - no gallery/file options
        saveToGallery: false,
        correctOrientation: true,
        width: 1024,
        height: 1024,
        promptLabelHeader: "Camera",
        promptLabelCancel: "Cancel",
        promptLabelPhoto: "Take Photo"
      });

      if (image.webPath) {
        // Save to device filesystem for offline access
        const savedFile = await savePhotoToDevice(image);
        return savedFile;
      }
      
      return null;
    } catch (error) {
      console.error('Error capturing photo:', error);
      toast.error('Failed to capture photo');
      return null;
    } finally {
      setIsCapturing(false);
    }
  };

  const selectFromGallery = async (): Promise<string | null> => {
    try {
      setIsCapturing(true);
      
      // Gallery picker only needs PHOTOS permission.
      const hasPermission = await ensurePermissions('photos');
      if (!hasPermission) {
        return null;
      }
      
      const image: Photo = await Camera.getPhoto({
        quality: 90,
        allowEditing: true,
        resultType: CameraResultType.Uri,
        source: CameraSource.Photos,
        correctOrientation: true,
        width: 1024,
        height: 1024
      });

      if (image.webPath) {
        const savedFile = await savePhotoToDevice(image);
        return savedFile;
      }
      
      return null;
    } catch (error) {
      console.error('Error selecting from gallery:', error);
      toast.error('Failed to select photo from gallery');
      return null;
    } finally {
      setIsCapturing(false);
    }
  };

  const savePhotoToDevice = async (photo: Photo): Promise<string> => {
    const fileName = `medikno_scan_${Date.now()}.jpeg`;
    
    if (Capacitor.isNativePlatform() && photo.path) {
      // For native platforms, copy to app directory
      try {
        const response = await fetch(photo.webPath!);
        const blob = await response.blob();
        
        // Convert to JPEG if not already
        const jpegBlob = await convertToJpeg(blob);
        const base64Data = await convertBlobToBase64(jpegBlob);
        
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Data
        });
        
        return savedFile.uri;
      } catch (error) {
        console.error('Error saving photo to device:', error);
        // If saving fails, return the webPath as fallback
        return photo.webPath!;
      }
    } else {
      // For web, convert to JPEG and return data URL
      try {
        const response = await fetch(photo.webPath!);
        const blob = await response.blob();
        const jpegBlob = await convertToJpeg(blob);
        return URL.createObjectURL(jpegBlob);
      } catch (error) {
        console.error('Error converting to JPEG:', error);
        return photo.webPath!;
      }
    }
  };

  const convertToJpeg = (blob: Blob): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((jpegBlob) => {
            if (jpegBlob) {
              resolve(jpegBlob);
            } else {
              reject(new Error('Failed to convert to JPEG'));
            }
          }, 'image/jpeg', 0.9);
        } else {
          reject(new Error('Failed to get canvas context'));
        }
      };
      
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  };

  const convertBlobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1]); // Remove data:image/jpeg;base64, prefix
      };
      reader.readAsDataURL(blob);
    });
  };

  return {
    capturePhoto,
    selectFromGallery,
    isCapturing
  };
};
