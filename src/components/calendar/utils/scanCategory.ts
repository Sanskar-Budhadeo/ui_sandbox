export type ScanCategory = 'face' | 'hair' | 'skin_area';

interface ServiceLike {
  name?: string;
  category?: string;
}

const PRIORITY: ScanCategory[] = ['face', 'hair', 'skin_area'];

function classify(text: string): ScanCategory | null {
  const t = text.toLowerCase();
  if (/\bhair\b|scalp|trichology|alopec/.test(t)) return 'hair';
  if (/face|facial|acne|melasma|pigment|wrinkle/.test(t)) return 'face';
  if (/skin/.test(t) && !/hair|scalp/.test(t)) return 'face';
  if (/body|arm|leg|back|neck|hand|foot|targeted|lesion|mole|wart/.test(t)) return 'skin_area';
  return null;
}

export function inferScanCategory(services?: ServiceLike[]): ScanCategory | null {
  if (!services?.length) return null;
  const found = new Set<ScanCategory>();
  for (const s of services) {
    const fromCat = s.category ? classify(s.category) : null;
    const fromName = s.name ? classify(s.name) : null;
    if (fromCat) found.add(fromCat);
    if (fromName) found.add(fromName);
  }
  for (const p of PRIORITY) if (found.has(p)) return p;
  return null;
}
