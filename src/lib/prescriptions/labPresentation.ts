export type LabDisplay = 'table' | 'inline';
export interface LabDetail { name?: string; test_name?: string; instructions?: string }
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c);

export function labDetails(labs: LabDetail[]) {
  return labs.map(lab => ({ name: (lab.name || lab.test_name || '').trim(), instructions: (lab.instructions || '').trim() })).filter(lab => lab.name);
}

export function renderLabSection(labs: LabDetail[], display: LabDisplay = 'table', translate: (text: string) => string = () => ''): string {
  const list = labDetails(labs);
  if (!list.length) return '';
  const text = (value: string) => {
    const translated = translate(value);
    return escape(value) + (translated && translated !== value ? ` (${escape(translated)})` : '');
  };
  const content = display === 'inline'
    ? `<strong>${text('Lab tests advised')}:</strong> ${list.map(lab => `<span data-no-translate>${text(lab.name)}</span>${lab.instructions ? ` (<span data-rx-lab-advice>${text(lab.instructions)}</span>)` : ''}`).join('; ')}`
    : `<strong>${text('Lab tests advised')}</strong><table style="width:100%;border-collapse:collapse;margin-top:4px;"><thead><tr><th>#</th><th>${text('Test')}</th><th>${text('Instructions')}</th></tr></thead><tbody>${list.map((lab, index) => `<tr><td>${index + 1}</td><td>${text(lab.name)}</td><td>${text(lab.instructions)}</td></tr>`).join('')}</tbody></table>`;
  return `<section data-rx-labs data-lab-display="${display}" data-lab-details="${escape(JSON.stringify(list))}" style="font-size:12px;margin:8px 0;overflow-wrap:anywhere;">${content}</section>`;
}

export function readLabSection(section: Element): LabDetail[] {
  const saved = section.getAttribute('data-lab-details');
  if (saved) {
    try {
      const list: unknown = JSON.parse(saved);
      if (Array.isArray(list)) return list.filter(lab => lab && typeof lab.name === 'string' && typeof lab.instructions === 'string');
    } catch { /* Legacy HTML is read below. */ }
  }
  const content = section.matches('section') ? section : section.nextElementSibling;
  if (!content) return [];
  if (content.matches('ol, ul')) return [...content.querySelectorAll('li')].map(li => ({ name: li.querySelector('strong')?.textContent || li.textContent || '', instructions: li.querySelector('span')?.textContent || '' }));
  return [...content.querySelectorAll('tbody tr')].map(row => ({ name: row.children[1]?.textContent || '', instructions: row.children[2]?.textContent || '' }));
}

/** Replace only lab sections; preserve saved medicine order, clinical text and branding. */
export function applyLabPresentation(html: string, display: LabDisplay, labs?: LabDetail[]): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const sections: Element[] = [...doc.querySelectorAll('section[data-rx-labs]')];
  for (const heading of doc.querySelectorAll('[data-rx-labs]:not(section), h3, h4')) {
    if (!heading.hasAttribute('data-rx-labs') && !/^lab tests advised:?$/i.test(heading.textContent?.trim() || '')) continue;
    const next = heading.nextElementSibling;
    if (next?.matches('table, ol, ul')) sections.push(heading);
  }
  if (!sections.length) return labs?.length ? html.replace(/(<\/body>|$)/i, `${renderLabSection(labs, display)}$1`) : html;
  const first = sections[0];
  if (!first) return html;
  if (!labs && first.getAttribute('data-lab-display') === display) return html;
  const list = labs ?? sections.flatMap(readLabSection);
  first.insertAdjacentHTML('beforebegin', renderLabSection(list, display));
  for (const section of sections) {
    if (!section.matches('section')) section.nextElementSibling?.remove();
    section.remove();
  }
  return /<html[\s>]/i.test(html) ? `<!DOCTYPE html>${doc.documentElement.outerHTML}` : doc.body.innerHTML;
}