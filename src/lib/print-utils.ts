/**
 * Robust Print Utility
 * 
 * Ensures the browser print preview always appears, even when no printer is connected.
 * Handles image loading, cross-origin issues, and DOM readiness before triggering print.
 */

export interface SafePrintOptions {
  documentTitle?: string;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
  onError?: (error: Error) => void;
  waitForImages?: boolean;
  maxImageLoadTime?: number;
}

/**
 * Safely triggers the browser print dialog with guaranteed preview display
 */
export const safePrint = async (options: SafePrintOptions = {}): Promise<boolean> => {
  const {
    documentTitle,
    onBeforePrint,
    onAfterPrint,
    onError,
    waitForImages = true,
    maxImageLoadTime = 3000
  } = options;

  try {
    // Call before print callback
    onBeforePrint?.();

    // Set document title for PDF filename
    if (documentTitle) {
      document.title = documentTitle;
    }

    // Step 1: Wait for all images to load
    if (waitForImages) {
      await waitForImagesToLoad(maxImageLoadTime);
    }

    // Step 2: Fix cross-origin images (especially Supabase logos)
    fixCrossOriginImages();

    // Step 3: Wait for document ready state
    await waitForDocumentReady();

    // Step 4: Wait for render completion
    await waitForRenderCompletion();

    // Step 5: Setup afterprint event listener
    const afterPrintPromise = new Promise<void>((resolve) => {
      const handler = () => {
        window.removeEventListener('afterprint', handler);
        onAfterPrint?.();
        resolve();
      };
      window.addEventListener('afterprint', handler);
      
      // Fallback timeout in case afterprint doesn't fire
      setTimeout(() => {
        window.removeEventListener('afterprint', handler);
        onAfterPrint?.();
        resolve();
      }, 1000);
    });

    // Step 6: Trigger print dialog
    window.print();

    // Wait for print dialog to close
    await afterPrintPromise;

    return true;
  } catch (error) {
    console.error('Print error:', error);
    const printError = error instanceof Error ? error : new Error('Print failed');
    onError?.(printError);
    return false;
  }
};

/**
 * Wait for all images to load with timeout
 */
const waitForImagesToLoad = async (maxWaitTime: number): Promise<void> => {
  const images = Array.from(document.querySelectorAll('img'));
  
  if (images.length === 0) {
    return Promise.resolve();
  }

  const imagePromises = images.map(img => {
    // Skip if already loaded
    if (img.complete && img.naturalHeight !== 0) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      const onLoad = () => {
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
        resolve();
      };

      const onError = () => {
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
        console.warn('Image failed to load:', img.src);
        resolve(); // Resolve anyway, don't block print
      };

      img.addEventListener('load', onLoad);
      img.addEventListener('error', onError);

      // Timeout fallback
      setTimeout(() => {
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
        resolve();
      }, maxWaitTime);
    });
  });

  await Promise.all(imagePromises);
};

/**
 * Fix cross-origin image issues (especially for Supabase storage)
 */
const fixCrossOriginImages = (): void => {
  const images = document.querySelectorAll('img');
  images.forEach(img => {
    if (img.src.includes('supabase.co') || img.src.includes('storage')) {
      img.crossOrigin = 'anonymous';
    }
  });
};

/**
 * Wait for document ready state
 */
const waitForDocumentReady = async (): Promise<void> => {
  if (document.readyState === 'complete') {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const onLoad = () => {
      window.removeEventListener('load', onLoad);
      resolve();
    };

    window.addEventListener('load', onLoad);

    // Fallback timeout
    setTimeout(() => {
      window.removeEventListener('load', onLoad);
      resolve();
    }, 2000);
  });
};

/**
 * Wait for render completion using requestAnimationFrame
 */
const waitForRenderCompletion = async (): Promise<void> => {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // Double RAF ensures DOM is painted
        setTimeout(() => resolve(), 100);
      });
    });
  });
};
