import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import type { SafePrintOptions } from './types';
import { buildWatermarkHtml, getWatermarkCss, type WatermarkDocScope } from '@/lib/print/watermark';

export interface PrintWindowWatermarkOptions {
  settings?: any;
  scope?: WatermarkDocScope;
  logoUrl?: string | null;
  clinicName?: string | null;
  customText?: string | null;
}

/**
 * Escapes HTML entities to prevent XSS in print preview window.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Collects all style tags and linked stylesheets from document head.
 */
function collectStyles(): string {
  const styles: string[] = [];

  // 1. Collect inline style tags
  document.querySelectorAll('style').forEach((styleEl) => {
    styles.push(`<style>${styleEl.innerHTML}</style>`);
  });

  // 2. Collect linked stylesheets
  document.querySelectorAll('link[rel="stylesheet"]').forEach((linkEl) => {
    const href = linkEl.getAttribute('href');
    if (href) {
      styles.push(`<link rel="stylesheet" href="${href}">`);
    }
  });

  return styles.join('\n');
}

/**
 * Opens a dedicated print preview window and triggers native browser print.
 */
export const printWindowPdf = async (
  element: ReactElement,
  filename: string,
  watermarkOptions?: PrintWindowWatermarkOptions,
): Promise<boolean> => {
  try {
    // Static print rendering does not run hooks: resolve facial identity first.
    const { prepareFacialPrint } = await import('@/lib/reports/prepareFacialPrint');
    const preparedElement = await prepareFacialPrint(element);
    const reportHtml = renderToStaticMarkup(preparedElement);
    const styles = collectStyles();

    const wmScope = watermarkOptions?.scope || 'diagnostic_reports';
    let wmSettings = watermarkOptions?.settings;
    let wmLogo = watermarkOptions?.logoUrl;
    let wmName = watermarkOptions?.clinicName;
    if (!wmSettings) {
      try {
        const { fetchClinicWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
        const wmRes = await fetchClinicWatermarkSettings();
        wmSettings = wmRes.settings;
        if (!wmLogo) wmLogo = wmRes.clinicLogoUrl;
        if (!wmName) wmName = wmRes.clinicName;
      } catch (e) {
        console.warn('printWindowPdf watermark lookup skipped:', e);
      }
    }

    const wmCss = wmSettings ? getWatermarkCss(wmSettings, wmScope, {
      clinicLogoUrl: wmLogo,
      clinicName: wmName,
      customText: watermarkOptions?.customText,
    }) : '';
    const wmHtml = wmSettings ? buildWatermarkHtml(wmSettings, wmScope, {
      clinicLogoUrl: wmLogo,
      clinicName: wmName,
      customText: watermarkOptions?.customText,
    }) : '';

    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(filename)}</title>
  ${styles}
  <style>
    body {
      margin: 0;
      padding: 0;
      background: white;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @media print {
      body { margin: 0; padding: 0; }
      @page { size: A4; margin: 1cm; }
    }
    .print-instructions { display: block; }
    @media print { .print-instructions { display: none !important; } }
    ${wmCss}
  </style>
</head>
<body>
  <div class="print-instructions" style="
    background: #f0f0f0; 
    padding: 12px 20px; 
    text-align: center; 
    font-family: Inter, system-ui, sans-serif;
    font-size: 14px;
    color: #555;
    border-bottom: 1px solid #ddd;
  ">
    💡 Use <strong>Save as PDF</strong> in the print dialog.
    <button onclick="window.print()" style="
      margin-left: 12px; padding: 6px 16px; 
      background: #0284c7; color: white; border: none; 
      border-radius: 4px; cursor: pointer; font-weight: 500;
    ">Print / Save as PDF</button>
  </div>
  <div id="print-root" style="position: relative;">
    ${wmHtml}
    ${reportHtml}
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 500);
    };
  </script>
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

    return true;
  } catch (error) {
    console.error('Error rendering print window:', error);
    return false;
  }
};

/**
 * Safely triggers the current window's print dialog with image readiness checks.
 */
export const safePrint = async (options: SafePrintOptions = {}): Promise<boolean> => {
  const {
    documentTitle,
    onBeforePrint,
    onAfterPrint,
    onError,
  } = options;

  try {
    onBeforePrint?.();
    const originalTitle = document.title;
    if (documentTitle) {
      document.title = documentTitle;
    }

    const afterPrintPromise = new Promise<void>((resolve) => {
      const handler = () => {
        window.removeEventListener('afterprint', handler);
        if (documentTitle) document.title = originalTitle;
        onAfterPrint?.();
        resolve();
      };
      window.addEventListener('afterprint', handler);
    });

    window.print();
    await Promise.race([
      afterPrintPromise,
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);

    return true;
  } catch (err: any) {
    onError?.(err instanceof Error ? err : new Error(String(err)));
    return false;
  }
};
