/**
 * Helpers to keep the Diagnosis section of a prescription HTML document in sync
 * with the structured prescription data. The same output is used by the preview
 * tab, the print window and the PDF export so all three always match.
 */

const DIAGNOSIS_MARKER = 'data-rx-diagnosis';

// Blocks previously written by this helper (identified by the data attribute)
const OWN_BLOCK_RE = new RegExp(
  `(?:<!--\\s*Diagnosis\\s*-->\\s*)?<div[^>]*${DIAGNOSIS_MARKER}[^>]*>[\\s\\S]*?<\\/div>`,
  'i'
);

// Blocks written by the edge-function generator: <div><h3>Diagnosis</h3><p>..</p></div>
const GENERATED_BLOCK_RE =
  /(?:<!--\s*Diagnosis\s*-->\s*)?<div[^>]*>\s*<h3[^>]*>\s*Diagnosis\s*<\/h3>\s*<p[^>]*>[\s\S]*?<\/p>\s*<\/div>/i;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Keep existing stationery while ordering the prescription metadata consistently. */
export function orderPrescriptionMetadata(html: string): string {
  const document = new DOMParser().parseFromString(html, 'text/html');
  const rx = Array.from(document.querySelectorAll('div, p')).find(el =>
    /^(Rx\s*(No\.?|Number)\s*:)/i.test(el.textContent?.trim() || '') &&
    !Array.from(el.children).some(child => /Rx\s*(No|Number)/i.test(child.textContent || '')));
  if (!rx?.parentElement) return html;
  const date = Array.from(rx.parentElement.children).find(el => /^(Prescription\s+)?Date\s*:/i.test(el.textContent?.trim() || ''));
  if (date && date !== rx) rx.parentElement.insertBefore(date, rx);
  return /<html[\s>]/i.test(html) ? `<!DOCTYPE html>${document.documentElement.outerHTML}` : document.body.innerHTML;
}

const buildDiagnosisBlock = (diagnosis: string): string => `<!-- Diagnosis -->
        <div ${DIAGNOSIS_MARKER}="1" style="margin-bottom: 20px;">
          <h3 style="margin: 0 0 8px; font-size: 14px; color: #666; text-transform: uppercase; letter-spacing: 0.5px;">Diagnosis</h3>
          <p style="margin: 0; color: #171717;">${escapeHtml(diagnosis).replace(/\n/g, '<br>')}</p>
        </div>`;

/**
 * Reads the diagnosis text out of a stored prescription HTML document.
 * Used as a fallback for older records that have no `prescription_metadata.diagnosis`.
 */
export const extractDiagnosisFromHtml = (html?: string | null): string => {
  if (!html) return '';
  const match = html.match(GENERATED_BLOCK_RE) || html.match(OWN_BLOCK_RE);
  if (!match) return '';
  const paragraph = match[0].match(/<p[^>]*>([\s\S]*?)<\/p>/i);
  if (!paragraph) return '';
  return paragraph[1]
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
};

/**
 * Replaces (or injects, or removes) the Diagnosis block inside a prescription
 * HTML document so it reflects the currently edited diagnosis.
 */
export const applyDiagnosisToHtml = (html: string, diagnosis?: string | null): string => {
  if (!html) return html;
  const clean = (diagnosis || '').trim();
  const hasExisting = OWN_BLOCK_RE.test(html) || GENERATED_BLOCK_RE.test(html);

  if (hasExisting) {
    const replacement = clean ? buildDiagnosisBlock(clean) : '';
    return OWN_BLOCK_RE.test(html)
      ? html.replace(OWN_BLOCK_RE, replacement)
      : html.replace(GENERATED_BLOCK_RE, replacement);
  }

  if (!clean) return html;

  const block = `${buildDiagnosisBlock(clean)}\n\n      `;

  // Preferred anchor: just above the Rx symbol emitted by the generator
  const rxSymbolRe = /(<!--\s*Rx Symbol\s*-->|<div[^>]*font-size:\s*32px[^>]*>\s*℞)/i;
  if (rxSymbolRe.test(html)) {
    return html.replace(rxSymbolRe, `${block}$1`);
  }

  // Fallback: above the frequency legend or the medications table
  const legendRe = /(<!--\s*Frequency Legend\s*-->)/i;
  if (legendRe.test(html)) {
    return html.replace(legendRe, `${block}$1`);
  }

  const tableRe = /(<table[^>]*>)/i;
  if (tableRe.test(html)) {
    return html.replace(tableRe, `${block}$1`);
  }

  return `${html}\n${buildDiagnosisBlock(clean)}`;
};
