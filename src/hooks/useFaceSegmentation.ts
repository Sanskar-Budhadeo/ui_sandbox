import { useCallback } from 'react';

export interface FaceDetectionResult {
  success: boolean;
  segmentedImageUrl?: string;
  originalImageUrl: string;
  confidence?: number;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export const useFaceSegmentation = () => {
  const detectAndSegmentFace = useCallback(async (imageElement: HTMLImageElement): Promise<FaceDetectionResult> => {
    // Face detection removed - always use original image
    console.log('Face detection disabled, using original image');
    return {
      success: false,
      originalImageUrl: imageElement.src,
    };
  }, []);

  const processImageBlob = useCallback(async (imageBlob: Blob): Promise<FaceDetectionResult> => {
    const imageUrl = URL.createObjectURL(imageBlob);
    console.log('Face detection disabled, using original image');
    return {
      success: false,
      originalImageUrl: imageUrl,
    };
  }, []);

  return {
    detectAndSegmentFace,
    processImageBlob,
    isDetecting: false,
  };
};