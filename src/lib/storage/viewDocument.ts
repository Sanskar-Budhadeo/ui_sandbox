import { toast } from 'sonner';
import { resolveStorageUrl } from './resolveStorageUrl';

export interface DocumentLike {
  file_url?: string | null;
  mime_type?: string | null;
  document_name?: string | null;
  document_category?: string | null;
}

/**
 * Checks whether a document is an HTML-based document (e.g. submitted intake forms)
 * that needs to be parsed and rendered with proper HTML MIME types / srcDoc,
 * because Supabase Storage serves all .html files with Content-Type: text/plain.
 */
export function isHtmlDocument(doc: DocumentLike): boolean {
  if (doc.mime_type === 'text/html') return true;
  if (doc.document_category === 'intake_form') return true;
  const url = doc.file_url || '';
  const name = doc.document_name || '';
  return /\.html?($|\?)/i.test(url) || /\.html?$/i.test(name);
}

/**
 * Enhances raw intake / document HTML with clean typography, responsive styles,
 * print CSS, and an embedded Print/Save PDF button so that when opened in a new tab
 * or rendered in an iframe it looks like a professional medical intake form.
 */
export function enhanceHtmlDocument(rawHtml: string, title?: string): string {
  let html = rawHtml || '';

  // If missing UTF-8 or viewport meta tags, inject them into <head>
  if (!html.includes('<meta charset')) {
    html = html.replace(/<head[^>]*>/i, '$&<meta charset="utf-8">');
  }
  if (!html.includes('viewport')) {
    html = html.replace(/<head[^>]*>/i, '$&<meta name="viewport" content="width=device-width, initial-scale=1.0">');
  }
  if (title && !html.includes('<title>')) {
    html = html.replace(/<head[^>]*>/i, `$&<title>${title}</title>`);
  }

  // Inject enhanced styling for clean display and print
  const customStyles = `
<style id="medikno-document-viewer-styles">
  @media print {
    body { padding: 0 !important; background: #ffffff !important; }
    .no-print { display: none !important; }
    @page { margin: 15mm; size: auto; }
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
    padding: 32px 24px !important;
    max-width: 820px !important;
    margin: 0 auto !important;
    color: #1e293b !important;
    background-color: #ffffff !important;
    line-height: 1.55 !important;
    -webkit-font-smoothing: antialiased;
  }
  h2 {
    color: #0f172a !important;
    font-size: 22px !important;
    font-weight: 700 !important;
    margin-top: 0 !important;
    margin-bottom: 8px !important;
    letter-spacing: -0.02em !important;
  }
  p {
    margin: 6px 0 !important;
    font-size: 13.5px !important;
    color: #475569 !important;
  }
  table {
    border-collapse: separate !important;
    border-spacing: 0 !important;
    width: 100% !important;
    margin: 20px 0 !important;
    border-radius: 8px !important;
    overflow: hidden !important;
    border: 1px solid #e2e8f0 !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04) !important;
  }
  th, td {
    border-bottom: 1px solid #e2e8f0 !important;
    border-right: 1px solid #e2e8f0 !important;
    padding: 10px 14px !important;
    text-align: left !important;
    vertical-align: top !important;
    font-size: 13.5px !important;
  }
  tr:last-child th, tr:last-child td {
    border-bottom: none !important;
  }
  th:last-child, td:last-child {
    border-right: none !important;
  }
  th {
    width: 38% !important;
    background: #f8fafc !important;
    font-weight: 600 !important;
    color: #334155 !important;
  }
  td {
    color: #0f172a !important;
    background: #ffffff !important;
    word-break: break-word !important;
  }
  tr:nth-child(even) td {
    background: #fcfcfd !important;
  }
  img {
    max-width: 320px !important;
    max-height: 140px !important;
    object-fit: contain !important;
    border: 1px solid #cbd5e1 !important;
    border-radius: 6px !important;
    background: #ffffff !important;
    display: block !important;
    margin-top: 8px !important;
    padding: 6px !important;
  }
  .print-action-bar {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    margin-bottom: 20px;
    padding-bottom: 12px;
    border-bottom: 1px solid #e2e8f0;
  }
  .print-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: #0f172a;
    color: #ffffff;
    border: none;
    padding: 7px 14px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    transition: background 0.15s ease;
  }
  .print-action-btn:hover {
    background: #334155;
  }
</style>
`;

  if (html.includes('</head>')) {
    html = html.replace('</head>', `${customStyles}</head>`);
  } else {
    html = `${customStyles}${html}`;
  }

  // Inject the Print / Save PDF top bar if not already present
  const printBar = `
<div class="no-print print-action-bar">
  <button class="print-action-btn" onclick="window.print()">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
    Print / Save as PDF
  </button>
</div>
`;

  if (html.includes('<body') && html.includes('>')) {
    html = html.replace(/(<body[^>]*>)/i, `$1${printBar}`);
  } else {
    html = `${printBar}${html}`;
  }

  return html;
}

/**
 * Fetches the HTML content for an HTML document and returns the enhanced HTML string.
 */
export async function fetchDocumentHtml(signedUrl: string, title?: string): Promise<string> {
  const res = await fetch(signedUrl);
  if (!res.ok) throw new Error(`Failed to fetch document (${res.status})`);
  const raw = await res.text();
  return enhanceHtmlDocument(raw, title);
}

/**
 * Opens a document in a new tab, handling HTML documents specially by fetching and creating
 * a Blob URL with text/html MIME type (or document.write), so the browser doesn't show
 * raw HTML code due to Supabase Storage's Content-Type: text/plain restriction.
 */
export async function openDocumentInNewTab(
  doc: DocumentLike,
  targetWindow?: Window | null
): Promise<void> {
  if (!doc.file_url) {
    targetWindow?.close();
    toast.error('No file link found for this document.');
    return;
  }

  // If no target window provided, open one immediately to preserve user gesture
  const win = targetWindow !== undefined ? targetWindow : window.open('about:blank', '_blank');
  if (win) {
    try {
      win.document.title = doc.document_name || 'Loading document...';
    } catch { /* noop */ }
  }

  try {
    const signedUrl = await resolveStorageUrl(doc.file_url);
    if (!signedUrl) {
      win?.close();
      toast.error('This file could not be found in storage.');
      return;
    }

    if (isHtmlDocument(doc)) {
      try {
        const enhancedHtml = await fetchDocumentHtml(signedUrl, doc.document_name || undefined);
        const blob = new Blob([enhancedHtml], { type: 'text/html;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);

        if (win && !win.closed) {
          try {
            win.location.href = blobUrl;
          } catch {
            win.document.open();
            win.document.write(enhancedHtml);
            win.document.close();
          }
        } else {
          window.open(blobUrl, '_blank', 'noopener,noreferrer');
        }
        return;
      } catch (err) {
        console.error('Failed to load and render HTML document:', err);
      }
    }

    // Default for images/PDFs: navigate the window to the signed URL
    if (win && !win.closed) {
      win.location.href = signedUrl;
    } else {
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    }
  } catch (err) {
    win?.close();
    console.error('Failed to open document:', err);
    toast.error('Could not open document.');
  }
}

