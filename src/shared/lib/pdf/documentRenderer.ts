/**
 * Document Renderer & DOM Preparation Engine
 * Handles image preloading, CORS attributes, and A4 width normalization.
 */

export const waitForContainerImages = async (
  container: HTMLElement,
  maxWaitTime = 8000,
): Promise<void> => {
  const images = Array.from(container.querySelectorAll('img'));

  // Warm up CSS background images (e.g. logos)
  const backgroundUrls: string[] = [];
  container.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const bg = window.getComputedStyle(el).backgroundImage;
    const match = bg && bg !== 'none' ? bg.match(/url\(["']?(.*?)["']?\)/) : null;
    if (match?.[1] && !match[1].startsWith('data:')) backgroundUrls.push(match[1]);
  });

  const backgroundWaits = backgroundUrls.map(
    (url) =>
      new Promise<void>((resolve) => {
        const probe = new Image();
        probe.crossOrigin = 'anonymous';
        const timer = setTimeout(resolve, maxWaitTime);
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        probe.onload = done;
        probe.onerror = done;
        probe.src = url;
      }),
  );

  const imageWaits = images.map(async (img) => {
    if (img.src && (img.src.includes('supabase.co') || /^https?:\/\//.test(img.src))) {
      if (!img.crossOrigin) img.crossOrigin = 'anonymous';
    }
    img.loading = 'eager';
    (img as any).decoding = 'sync';

    if (!(img.complete && img.naturalHeight !== 0)) {
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => resolve(), maxWaitTime);
        const done = () => {
          clearTimeout(timeout);
          img.removeEventListener('load', done);
          img.removeEventListener('error', done);
          resolve();
        };
        img.addEventListener('load', done);
        img.addEventListener('error', done);
      });
    }

    try {
      if ('decode' in img) {
        await (img as HTMLImageElement).decode();
      }
    } catch {
      // Decode errors are non-fatal fallback
    }
  });

  await Promise.all([...imageWaits, ...backgroundWaits]);
};

export const normalizeElementForA4 = (element: HTMLElement): void => {
  element.style.opacity = '1';
  element.style.position = 'static';
  element.style.overflow = 'visible';
  element.style.width = '794px';
  element.style.maxWidth = '794px';

  const page = element.querySelector('.rx-letterhead-page') as HTMLElement | null;
  if (page) {
    page.style.position = 'relative';
  } else if (element.classList.contains('rx-letterhead-page')) {
    element.style.position = 'relative';
  }

  element.querySelectorAll('img').forEach((img) => {
    if (img.classList.contains('lh-art')) {
      (img as HTMLImageElement).style.position = 'absolute';
      (img as HTMLImageElement).style.left = '0';
      (img as HTMLImageElement).style.width = '210mm';
      (img as HTMLImageElement).style.height = '297mm';
      (img as HTMLImageElement).style.maxWidth = 'none';
      (img as HTMLImageElement).style.maxHeight = 'none';
      return;
    }
    (img as HTMLImageElement).style.maxWidth = '100%';
    (img as HTMLImageElement).style.height = 'auto';
  });

  if (element.parentElement) {
    element.parentElement.style.overflow = 'visible';
    element.parentElement.style.width = '794px';
    element.parentElement.style.height = 'auto';
    element.parentElement.style.position = 'static';
    element.parentElement.style.opacity = '1';
  }
};
