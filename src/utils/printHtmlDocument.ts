import { stripHtmlCodeFences } from '@/utils/renderPrintElement';
import { preprintedPrintCss, type PreprintedSetting } from '@/lib/print/preprintedStationery';
import { buildWatermarkHtml, getWatermarkCss, type WatermarkDocScope } from '@/lib/print/watermark';

export interface PrintHtmlWatermarkOptions {
  settings?: any;
  scope?: WatermarkDocScope;
  logoUrl?: string | null;
  clinicName?: string | null;
  customText?: string | null;
}

function extractBodyAndStyles(rawHtml: string): { bodyContent: string; extraStyles: string } {
  const cleaned = stripHtmlCodeFences(rawHtml || '').trim();
  if (!cleaned) return { bodyContent: '', extraStyles: '' };

  // If it's already a full HTML document, extract style tags and the body inner content
  // so we avoid creating invalid nested <html><head>...<body><!DOCTYPE... tags.
  if (/<html[\s>]/i.test(cleaned) || /<!DOCTYPE/i.test(cleaned)) {
    const styleMatches = cleaned.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
    const extraStyles = styleMatches.join('\n');

    const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const bodyContent = bodyMatch
      ? bodyMatch[1]
      : cleaned.replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<\/?(?:html|head|body)[^>]*>/gi, '');

    return { bodyContent, extraStyles };
  }

  return { bodyContent: cleaned, extraStyles: '' };
}

/**
 * Open an HTML document in a print window, wait until layout has settled
 * and images have loaded, and only then invoke print. Prevents printing with
 * a blank preview in Chromium.
 */
export const printHtmlDocument = (
  html: string,
  title = 'Prescription',
  stationery: PreprintedSetting = { enabled: false, topMm: 45 },
  watermarkOptions?: PrintHtmlWatermarkOptions
): boolean => {
  let printWindow = window.open('', '_blank', 'width=900,height=1000');
  let fallbackFrame: HTMLIFrameElement | undefined;
  if (!printWindow) {
    fallbackFrame = document.createElement('iframe');
    fallbackFrame.title = 'Prescription print';
    fallbackFrame.setAttribute('aria-hidden', 'true');
    fallbackFrame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px;border:0;';
    document.body.appendChild(fallbackFrame);
    printWindow = fallbackFrame.contentWindow;
  }
  if (!printWindow) { fallbackFrame?.remove(); return false; }
  const targetWindow = printWindow;
  if (fallbackFrame) {
    const frame = fallbackFrame;
    targetWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
    setTimeout(() => frame.remove(), 300000);
  }

  const { bodyContent, extraStyles } = extractBodyAndStyles(html);
  const usesLetterhead = /class=["'][^"']*\brx-letterhead-page\b/i.test(bodyContent);

  const doc = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    ${extraStyles}
    <style>
      @page {
        size: A4;
        margin: ${usesLetterhead ? '0' : '8mm 10mm'};
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }
      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff !important;
        color: #171717 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body {
        font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
        padding: ${usesLetterhead ? '0' : '8px'};
        width: 100% !important;
      }
      img {
        max-width: 100%;
        height: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        margin-bottom: 12px !important;
      }
      td, th {
        word-break: break-word;
        padding: 6px 8px !important;
      }
      tr, td, th {
        page-break-inside: avoid;
        break-inside: avoid;
      }
      [data-rx-footer], [data-rx-disclaimer] {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      div[style*="margin-top: 36px"], div[style*="margin-top:36px"],
      div[style*="margin-top: 30px"], div[style*="margin-top:30px"] { margin-top: 14px !important; }
      div[style*="margin-top: 24px"], div[style*="margin-top:24px"],
      div[style*="margin-top: 20px"], div[style*="margin-top:20px"] { margin-top: 10px !important; }
      div[style*="margin-bottom: 24px"], div[style*="margin-bottom:24px"],
      div[style*="margin-bottom: 20px"], div[style*="margin-bottom:20px"],
      div[style*="margin-bottom: 18px"], div[style*="margin-bottom:18px"] { margin-bottom: 10px !important; }
      div[style*="padding: 16px"], div[style*="padding:16px"] { padding: 10px 14px !important; }

      /* Fix Chromium clipping on letterhead and overflow containers during print */
      .rx-letterhead-page {
        overflow: visible !important;
        width: 210mm !important;
        min-height: 0 !important;
          box-sizing: border-box !important;
      }
      @media print {
        html, body {
          width: 100% !important;
          height: auto !important;
          overflow: visible !important;
          background: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .rx-letterhead-page {
          overflow: visible !important;
          width: 210mm !important;
          min-height: 0 !important;
          box-sizing: border-box !important;
        }
        .no-print {
          display: none !important;
        }
      }
      ${preprintedPrintCss(stationery)}
      ${watermarkOptions?.settings ? getWatermarkCss(watermarkOptions.settings, watermarkOptions.scope || 'prescriptions', {
        clinicLogoUrl: watermarkOptions.logoUrl,
        clinicName: watermarkOptions.clinicName,
        customText: watermarkOptions.customText,
      }) : ''}
    </style>
  </head>
  <body>
    ${watermarkOptions?.settings ? buildWatermarkHtml(watermarkOptions.settings, watermarkOptions.scope || 'prescriptions', {
      clinicLogoUrl: watermarkOptions.logoUrl,
      clinicName: watermarkOptions.clinicName,
      customText: watermarkOptions.customText,
    }) : ''}
    <div class="no-print" style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;padding:8px 16px;display:flex;align-items:center;justify-content:space-between;font-family:sans-serif;font-size:12px;color:#475569;">
      <span>Prescription Print Preview</span>
      <button onclick="window.print()" style="background:#0284c7;color:#fff;border:none;border-radius:4px;padding:5px 14px;cursor:pointer;font-weight:600;font-size:12px;">Print Document</button>
    </div>
    ${bodyContent}
    <script>
      window.__printed = false;
      function safeTriggerPrint() {
        if (window.__printed) return;
        window.__printed = true;
        try {
          window.focus();
          window.print();
        } catch (e) {
          console.error('print() error:', e);
        }
      }
      // Allow layout and webfonts to settle before invoking native print
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function() {
          setTimeout(safeTriggerPrint, 500);
        });
      }
      window.addEventListener('load', function() {
        setTimeout(safeTriggerPrint, 500);
      });
      // Fallback timer in case load event does not fire
      setTimeout(safeTriggerPrint, 1200);
    </script>
  </body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(doc);
  printWindow.document.close();

  let printed = false;
  const triggerPrint = async () => {
    if (printed) return;
    try {
      const images = Array.from(targetWindow.document.images || []);
      await Promise.all(
        images.map((img) =>
          img.complete && img.naturalHeight !== 0
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                const timer = setTimeout(resolve, 3000);
                const done = () => {
                  clearTimeout(timer);
                  resolve();
                };
                img.addEventListener('load', done, { once: true });
                img.addEventListener('error', done, { once: true });
              }),
        ),
      );
      try {
        await (targetWindow.document as any).fonts?.ready;
      } catch {
        /* noop */
      }
    } catch {
      /* noop */
    }

    // Delay calling print to give Chromium time to layout and paint the page
    setTimeout(() => {
      if (printed) return;
      printed = true;
      try {
        if (!targetWindow.closed && !(targetWindow as any).__printed) {
          (targetWindow as any).__printed = true;
          targetWindow.focus();
          targetWindow.print();
        }
      } catch (e) {
        console.warn('[printHtmlDocument] print trigger warning', e);
      }
    }, 600);
  };

  setTimeout(() => {
    void triggerPrint();
  }, 100);

  return true;
};
