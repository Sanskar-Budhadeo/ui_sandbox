/**
 * Client-side image preprocessor for dermatoscope and clinical scans.
 * KAN-36: Downscales 4K/high-res scan images to max 1920x1080 and compresses
 * to WebP (or JPEG fallback) at 0.85 quality to prevent edge function timeouts.
 */

export interface PreprocessOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  mimeType?: 'image/webp' | 'image/jpeg';
}

export async function preprocessScanImage(
  input: File | Blob | string,
  options: PreprocessOptions = {}
): Promise<{ blob: Blob; file?: File; dataUrl: string; width: number; height: number }> {
  const {
    maxWidth = 1920,
    maxHeight = 1080,
    quality = 0.85,
    mimeType = 'image/jpeg',
  } = options;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const cleanUp = (objectUrl?: string) => {
      if (objectUrl && typeof input !== 'string') {
        URL.revokeObjectURL(objectUrl);
      }
    };

    let objectUrl: string | undefined;
    if (typeof input === 'string') {
      img.src = input;
    } else {
      objectUrl = URL.createObjectURL(input);
      img.src = objectUrl;
    }

    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      // Scale down proportionally if exceeding bounds
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        cleanUp(objectUrl);
        reject(new Error('Failed to obtain 2D canvas context'));
        return;
      }

      // Smooth downsampling
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          cleanUp(objectUrl);
          if (!blob) {
            reject(new Error('Canvas toBlob conversion failed'));
            return;
          }

          const originalName = input instanceof File ? input.name : 'scan_processed.jpg';
          const extension = mimeType === 'image/webp' ? '.webp' : '.jpg';
          const newName = originalName.replace(/\.[^/.]+$/, '') + extension;

          const file = new File([blob], newName, { type: mimeType });
          const dataUrl = canvas.toDataURL(mimeType, quality);

          resolve({
            blob,
            file,
            dataUrl,
            width,
            height,
          });
        },
        mimeType,
        quality
      );
    };

    img.onerror = (err) => {
      cleanUp(objectUrl);
      reject(new Error('Failed to load image for downscaling'));
    };
  });
}
