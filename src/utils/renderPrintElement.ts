import React from 'react';
import { createRoot, Root } from 'react-dom/client';

/**
 * Wait for all <img> elements inside a container to load (or fail) before
 * resolving. Used so html2canvas captures fully-rendered images.
 */
export const waitForContainerImages = async (
  container: HTMLElement,
  maxWaitTime = 8000,
): Promise<void> => {
  const images = Array.from(container.querySelectorAll('img'));

  // Also warm up CSS background images (clinic logos are often set this way)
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

    // decode() guarantees pixels are ready before html2canvas rasterises.
    try {
      await (img.decode?.() ?? Promise.resolve());
    } catch {
      /* broken/CORS image — ignore */
    }
  });

  await Promise.all([...imageWaits, ...backgroundWaits]);
};


/**
 * Render a React element off-screen at A4 width into a hidden container,
 * wait for images, and return the container plus a cleanup function.
 *
 * Pass the container to `usePdfDownload().downloadPdf(container, ...)` and
 * call `cleanup()` once the PDF/blob is ready.
 */
export const renderPrintElement = async (
  element: React.ReactElement,
  options: { settleMs?: number; postSettleMs?: number; maxImageWaitMs?: number } = {},
): Promise<{ container: HTMLDivElement; cleanup: () => void }> => {
  const { settleMs = 500, postSettleMs = 300, maxImageWaitMs = 5000 } = options;

  // Off-screen host kept in normal document flow so html2canvas can measure
  // the rendered content's natural height. Using `position: fixed` with
  // `overflow: hidden` collapses the captured bounding box to ~1px and
  // produces a blank PDF, so we push the host far off-screen instead and
  // let it grow naturally.
  const host = document.createElement('div');
  host.style.position = 'absolute';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = '794px'; // A4 width @ 96dpi (matches html2canvas windowWidth)
  host.style.background = 'white';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';
  document.body.appendChild(host);

  // Inner container handed to html2pdf — A4 width in pixels for deterministic layout.
  const container = document.createElement('div');
  container.style.width = '794px';
  container.style.background = 'white';
  container.style.boxSizing = 'border-box';
  host.appendChild(container);

  const root: Root = createRoot(container);
  root.render(element);

  await new Promise((r) => setTimeout(r, settleMs));
  await waitForContainerImages(container, maxImageWaitMs);
  await new Promise((r) => setTimeout(r, postSettleMs));

  const cleanup = () => {
    try {
      root.unmount();
    } catch {
      /* noop */
    }
    if (host.parentNode) host.parentNode.removeChild(host);
  };

  return { container, cleanup };
};

/** Strip ```html … ``` fences that AI-generated prescription HTML sometimes carries. */
export const stripHtmlCodeFences = (html: string): string =>
  (html || '').replace(/^\s*```(?:html)?\s*\n?/i, '').replace(/\n?```\s*$/, '');

/**
 * Mount a raw HTML string off-screen at A4 width so html2canvas can measure and
 * capture it reliably (a bare div appended to body inherits app styles and can
 * collapse to a blank capture). Waits for images before resolving.
 */
export const renderPrintHtml = async (
  html: string,
  options: { settleMs?: number; maxImageWaitMs?: number } = {},
): Promise<{ container: HTMLDivElement; cleanup: () => void }> => {
  const { settleMs = 300, maxImageWaitMs = 8000 } = options;

  const host = document.createElement('div');
  host.style.position = 'absolute';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = '794px';
  host.style.background = '#ffffff';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const container = document.createElement('div');
  container.style.width = '794px';
  container.style.background = '#ffffff';
  container.style.color = '#111111';
  container.style.boxSizing = 'border-box';
  container.style.overflow = 'visible';

  // Normalisation so wide tables / oversized logos cannot overflow the A4 canvas
  // and compacting excessive vertical margins so only the footer is never orphaned onto page 2.
  const normalise = document.createElement('style');
  normalise.textContent = `
    .l-print-root, .l-print-root * { box-sizing: border-box; max-width: 100%; }
    .l-print-root img:not(.lh-art) { max-width: 100% !important; height: auto !important; }
    .l-print-root img.lh-art { position: absolute !important; left: 0 !important; width: 210mm !important; height: 297mm !important; max-width: none !important; max-height: none !important; }
    .l-print-root table { width: 100% !important; border-collapse: collapse; table-layout: fixed; margin-bottom: 12px !important; }
    .l-print-root td, .l-print-root th { word-break: break-word; overflow-wrap: anywhere; padding: 6px 8px !important; }
    .l-print-root tr, .l-print-root td, .l-print-root th, .l-print-root img { page-break-inside: avoid; break-inside: avoid; }
    .l-print-root body { margin: 0 !important; padding: 0 !important; }
    .l-print-root [data-rx-footer], .l-print-root [data-rx-disclaimer] {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .l-print-root div[style*="margin-top: 36px"], .l-print-root div[style*="margin-top:36px"],
    .l-print-root div[style*="margin-top: 30px"], .l-print-root div[style*="margin-top:30px"] {
      margin-top: 14px !important;
    }
    .l-print-root div[style*="margin-top: 24px"], .l-print-root div[style*="margin-top:24px"],
    .l-print-root div[style*="margin-top: 20px"], .l-print-root div[style*="margin-top:20px"] {
      margin-top: 10px !important;
    }
    .l-print-root div[style*="margin-bottom: 24px"], .l-print-root div[style*="margin-bottom:24px"],
    .l-print-root div[style*="margin-bottom: 20px"], .l-print-root div[style*="margin-bottom:20px"],
    .l-print-root div[style*="margin-bottom: 18px"], .l-print-root div[style*="margin-bottom:18px"] {
      margin-bottom: 10px !important;
    }
    .l-print-root div[style*="padding: 16px"], .l-print-root div[style*="padding:16px"] {
      padding: 10px 14px !important;
    }
  `;
  container.className = 'l-print-root';
  container.appendChild(normalise);

  const content = document.createElement('div');
  content.innerHTML = stripHtmlCodeFences(html);
  container.appendChild(content);

  host.appendChild(container);
  document.body.appendChild(host);

  await new Promise((r) => setTimeout(r, settleMs));
  await waitForContainerImages(container, maxImageWaitMs);
  // Let fonts finish so glyph metrics are final before rasterisation.
  try {
    await (document as any).fonts?.ready;
  } catch {
    /* noop */
  }
  await new Promise((r) => setTimeout(r, 150));


  const cleanup = () => {
    if (host.parentNode) host.parentNode.removeChild(host);
  };

  return { container, cleanup };
};
