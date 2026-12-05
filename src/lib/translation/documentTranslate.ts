/**
 * documentTranslate — translates printable clinic documents (case sheet, consent,
 * lab report, invoice, prescription) into a language managed in Super Admin →
 * Prescription Languages. Medicine/product names, patient details, dates,
 * follow-up dates, age, contact numbers, codes and amounts stay in English
 * (enforced both locally and by the translate-prescription edge function prompt).
 */
import { supabase } from '@/integrations/supabase/client';

export const DOC_LANG_KEY = 'medikno:doc-lang';
export const getDocLanguage = () => localStorage.getItem(DOC_LANG_KEY) || 'en';
export const setDocLanguage = (code: string) => localStorage.setItem(DOC_LANG_KEY, code);

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CODE', 'PRE']);
// Pure numbers, amounts, dates, codes — nothing to translate.
const NOTHING_TO_TRANSLATE = /^[\s\d.,:;%/₹$+\-–—()#*|x×@]*$/i;
// Patient demographics, dates, follow-up labels/dates, and Rx codes stay in English for compact print.
const KEEP_ENGLISH_PATTERNS = [
  /^(?:rx|℞)$/i,
  /^rx\s*no:?$/i,
  /^rx-\d{4}-\d+$/i,
  /^date:?$/i,
  /^follow[- ]up:?$/i,
  /^\d{1,3}\s*(?:yrs?|years?|yr)(?:\s*[·•]\s*.*)?$/i,
  /^(?:date:\s*)?(?:\d{1,2}\s+[a-z]{3,9},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{1,2}-\d{1,2})$/i,
];

const collectTextNodes = (root: Node, skipCompactMeta = false): Text[] => {
  const out: Text[] = [];
  const doc = root.ownerDocument || (root as Document);
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const t = n.nodeValue || '';
      const trimmed = t.trim();
      if (!trimmed || NOTHING_TO_TRANSLATE.test(t)) return NodeFilter.FILTER_REJECT;
      if (skipCompactMeta && KEEP_ENGLISH_PATTERNS.some((re) => re.test(trimmed))) {
        return NodeFilter.FILTER_REJECT;
      }
      let p = n.parentElement;
      while (p) {
        if (
          SKIP_TAGS.has(p.tagName.toUpperCase()) ||
          p.getAttribute('translate') === 'no' ||
          p.hasAttribute('data-no-translate') ||
          p.hasAttribute('data-watermark-layer')
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        p = p.parentElement;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n: Node | null;
  while ((n = walker.nextNode())) out.push(n as Text);
  return out;
};

export const translateStrings = async (strings: string[], language: string): Promise<string[]> => {
  if (!language || language === 'en' || !strings.length) return strings;
  const unique = Array.from(new Set(strings.map((s) => s.trim())));
  const map = new Map<string, string>();
  for (let i = 0; i < unique.length; i += 150) {
    const chunk = unique.slice(i, i + 150);
    const { data, error } = await supabase.functions.invoke('translate-prescription', {
      body: { language, strings: chunk, context: 'document' },
    });
    if (error || (data as any)?.error) throw new Error((data as any)?.error || error?.message || 'Translation failed');
    const tr: string[] = (data as any)?.translations || [];
    chunk.forEach((s, j) => map.set(s, tr[j] || s));
  }
  return strings.map((s) => {
    const lead = s.match(/^\s*/)?.[0] || '';
    const trail = s.match(/\s*$/)?.[0] || '';
    return lead + (map.get(s.trim()) || s.trim()) + trail;
  });
};

/** Translate a live DOM subtree in place. Returns a function that restores English. */
export const translateElement = async (root: Element, language: string): Promise<() => void> => {
  if (!language || language === 'en') return () => {};
  const nodes = collectTextNodes(root);
  const originals = nodes.map((n) => n.nodeValue || '');
  const translated = await translateStrings(originals, language);
  nodes.forEach((n, i) => { n.nodeValue = translated[i]; });
  return () => nodes.forEach((n, i) => { n.nodeValue = originals[i]; });
};

/** Add regional text beneath the original text without replacing doctor edits. */
export const translateHtmlBilingual = async (html: string, language: string): Promise<string> => {
  if (!language || language === 'en') return html;
  const isFullDoc = /<html[\s>]/i.test(html);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const nodes = collectTextNodes(doc.body, true);
  const originals = nodes.map((node) => node.nodeValue || '');
  const translated = await translateStrings(originals, language);
  nodes.forEach((node, i) => {
    const text = translated[i];
    if (!text || text.trim() === originals[i].trim()) return;
    const wrapper = doc.createElement('span');
    wrapper.append(doc.createTextNode(originals[i]), doc.createElement('br'));
    const regional = doc.createElement('span');
    regional.lang = language;
    regional.textContent = text;
    wrapper.append(regional);
    node.replaceWith(wrapper);
  });
  return isFullDoc ? '<!DOCTYPE html>' + doc.documentElement.outerHTML : doc.body.innerHTML;
};

/** Translate a full HTML string (document or fragment). */
export const translateHtml = async (html: string, language: string): Promise<string> => {
  if (!language || language === 'en') return html;
  const isFullDoc = /<html[\s>]/i.test(html);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  await translateElement(doc.body, language);
  if (language) doc.documentElement.setAttribute('lang', language);
  return isFullDoc ? '<!DOCTYPE html>' + doc.documentElement.outerHTML : doc.body.innerHTML;
};

/** Translate a page region, open the print dialog, then switch back to English. */
export const printTranslated = async (root: Element, language: string = getDocLanguage()) => {
  let undo = () => {};
  try { undo = await translateElement(root, language); } catch (e) { console.warn('Translation failed, printing English', e); }
  const restore = () => { undo(); window.removeEventListener('afterprint', restore); };
  window.addEventListener('afterprint', restore);
  setTimeout(() => window.print(), 50);
};
