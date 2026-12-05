import { translateStrings } from '@/lib/translation/documentTranslate';

export interface RxMultilingual {
  default_language: string;
  mode: 'dual' | 'single';
  translate_instructions: boolean;
  translate_dosage_duration: boolean;
  translate_headers: boolean;
  translate_advice: boolean;
  translate_diagnosis: boolean;
  translate_lab_advice: boolean;
}
export const DEFAULT_RX_MULTILINGUAL: RxMultilingual = {
  default_language: 'en', mode: 'dual', translate_instructions: true,
  translate_dosage_duration: true, translate_headers: true, translate_advice: true,
  translate_diagnosis: false, translate_lab_advice: true,
};
export function resolveRxMultilingual(raw?: Partial<RxMultilingual> | null): RxMultilingual {
  const result = { ...DEFAULT_RX_MULTILINGUAL, ...raw };
  result.default_language = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/.test(result.default_language || '') ? result.default_language : 'en';
  result.mode = raw?.mode === 'single' ? 'single' : 'dual';
  return result;
}
type Field = 'headers' | 'instructions' | 'dosage_duration' | 'advice' | 'diagnosis' | 'lab_advice';
const headerField = (label: string): Field | null => {
  if (/^(dosage|dose|frequency|timing|duration|where|site)$/.test(label)) return 'dosage_duration';
  if (/^(instructions|notes|precautions)$/.test(label)) return 'instructions';
  return null;
};

/** Only clinical content is eligible; identity, drug names, salts, strengths and codes stay English. */
export async function translateRxHtml(html: string, settings: RxMultilingual, language = settings.default_language): Promise<string> {
  if (!language || language === 'en') return html;
  const full = /<html[\s>]/i.test(html);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (doc.querySelector('[data-rx-translated]')) return html;
  const mark = (el: Element, field: Field) => el.setAttribute('data-rx-translate', field);
  doc.querySelectorAll('table').forEach(table => {
    const heads = Array.from(table.querySelectorAll('thead th')).map(h => (h.textContent || '').trim().toLowerCase());
    const isLab = heads.includes('test') || heads.includes('lab test');
    table.querySelectorAll('thead th').forEach(h => mark(h, 'headers'));
    table.querySelectorAll('tbody tr').forEach(row => Array.from(row.children).forEach((cell, index) => {
      const field = (cell.getAttribute('data-rx-translate') as Field | null) || headerField(heads[index] || '');
      if (field) mark(cell, isLab ? 'lab_advice' : field);
      else cell.setAttribute('data-no-translate', '');
      cell.querySelectorAll('[style*="monospace"]').forEach(n => n.setAttribute('translate', 'no'));
    }));
  });
  const sections: [string, Field][] = [
    ['[data-rx-diagnosis]', 'diagnosis'], ['[data-rx-instructions]', 'advice'],
    ['[data-rx-advice]', 'advice'], ['[data-rx-lab-advice]', 'lab_advice'],
  ];
  sections.forEach(([selector, field]) => doc.querySelectorAll(selector).forEach(el => mark(el, field)));
  doc.querySelectorAll('h3, h4, strong').forEach(el => {
    const label = (el.textContent || '').trim().toLowerCase().replace(/:$/, '');
    const field: Field | null = label === 'diagnosis' ? 'diagnosis'
      : /^(advice|instructions|warnings & precautions|warnings|precautions)$/.test(label) ? 'advice'
      : /^(lab tests|lab tests advised|procedures|recommended procedures|follow-up)$/.test(label) ? 'headers' : null;
    if (!field || el.closest('table')) return;
    // Never mark a page-wide wrapper: sections must be genuinely bounded.
    if (field !== 'headers' && el.parentElement && !el.parentElement.querySelector('table')) mark(el.parentElement, field);
    mark(el, 'headers');
    if (field === 'headers' && /lab/.test(label)) el.nextElementSibling?.querySelectorAll('li span').forEach(n => mark(n, 'lab_advice'));
  });
  // Legacy saved prescriptions sometimes contain a standalone dose line instead of a table.
  doc.querySelectorAll('div,p').forEach(el => {
    if (el.children.length || el.closest('table,[data-no-translate],.clinic-print-header')) return;
    if (/^(dose|dosage|duration) (corrected|is|of|for|to)\b/i.test(el.textContent || '')) mark(el, 'dosage_duration');
  });
  const nodes: Text[] = [];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script,style,svg,[data-no-translate],[translate="no"],[data-rx-footer],[data-rx-disclaimer],.clinic-print-header')) continue;
    const field = parent.closest('[data-rx-translate]')?.getAttribute('data-rx-translate') as Field | undefined;
    if (!field || !settings[`translate_${field}`] || !node.textContent?.trim()) continue;
    if (/^[\s\d.,:;%/₹+\-–—()#*|×]+$/.test(node.textContent)) continue;
    nodes.push(node as Text);
  }
  const originals = nodes.map(n => n.nodeValue || '');
  const translated = await translateStrings(originals, language);
  nodes.forEach((n, i) => {
    const text = translated[i];
    if (!text || text.trim() === originals[i].trim()) return;
    const wrapper = doc.createElement('span');
    wrapper.setAttribute('data-rx-translated', settings.mode);
    if (settings.mode === 'dual') wrapper.append(doc.createTextNode(originals[i]), doc.createElement('br'));
    const regional = doc.createElement('span');
    regional.lang = language;
    regional.textContent = text;
    wrapper.append(regional);
    n.replaceWith(wrapper);
  });
  return full ? '<!DOCTYPE html>' + doc.documentElement.outerHTML : doc.body.innerHTML;
}
