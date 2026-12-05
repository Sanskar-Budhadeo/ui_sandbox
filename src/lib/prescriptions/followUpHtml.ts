import { format, isValid, parseISO } from 'date-fns';

/** "2026-11-20" → "20 Nov 2026"; free text is kept as typed. */
export function formatFollowUp(value?: string | null): string {
  const v = (value || '').trim();
  if (!v) return '';
  const d = /^\d{4}-\d{2}-\d{2}/.test(v) ? parseISO(v) : null;
  return d && isValid(d) ? format(d, 'dd MMM yyyy') : v;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function followUpBlock(value?: string | null): string {
  const text = formatFollowUp(value);
  if (!text) return '';
  return `<div data-rx-followup="1" style="margin-top:14px;padding:10px 14px;background-color:#eff6ff;border-radius:6px;border-left:4px solid #3b82f6;font-size:12px;"><strong style="color:#1e40af;">Follow-up:</strong> <span style="color:#1e3a8a;">${esc(text)}</span></div>`;
}

/**
 * Puts the chosen follow-up date on an existing prescription page, replacing any
 * earlier one. It goes before the signature/footer when present, else at the end.
 */
export function applyFollowUpToHtml(html: string, value?: string | null): string {
  const cleaned = html.replace(/<div data-rx-followup="1"[^>]*>[\s\S]*?<\/span><\/div>/g, '');
  const block = followUpBlock(value);
  if (!block) return cleaned;
  const anchor = cleaned.search(/<div[^>]*data-rx-footer|<\/body>/);
  if (anchor >= 0) return cleaned.slice(0, anchor) + block + cleaned.slice(anchor);
  return cleaned + block;
}
