export type SafetySeverity = 'major' | 'moderate' | 'minor';

export interface SafetyFinding {
  id: string;
  type: 'interaction' | 'allergy' | 'duplicate';
  severity: SafetySeverity;
  title: string;
  description?: string | null;
  recommendation?: string | null;
  medA?: string;
  medB?: string;
  genericA?: string | null;
  genericB?: string | null;
  pairKey?: string;
  source?: 'database' | 'ai' | 'rule';
}

export const normalizeMedText = (value?: string | null): string =>
  (value || '').trim().replace(/\s+/g, ' ').toLowerCase();

export const stripStrengthText = (value: string): string =>
  value
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ug|g|gm|ml|l|iu|%|w\/w|w\/v|v\/v)\b/gi, ' ')
    .replace(
      /\b(?:tablet|tab|capsule|cap|syrup|gel|cream|ointment|lotion|drops|solution|wash|soap|shampoo|spray|serum|inj|injection)s?\b/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();

export function splitIngredientTokens(value?: string | null): string[] {
  const norm = normalizeMedText(value);
  if (!norm) return [];
  const parts = new Set<string>([norm]);
  const stripped = normalizeMedText(stripStrengthText(norm));
  if (stripped && stripped.length >= 3) parts.add(stripped);

  for (const base of [norm, stripped]) {
    if (!base) continue;
    for (const piece of base.split(/[+/&,;]|\s+\b(?:with|and)\b\s+/i)) {
      const cleaned = normalizeMedText(stripStrengthText(piece)) || normalizeMedText(piece);
      if (cleaned.length >= 3) parts.add(cleaned);
    }
  }
  return Array.from(parts);
}

export function sanitizePostgrestTerm(value: string): string {
  return value.replace(/[%_,()"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function rowMatchesMedTokens(
  rowTextFields: Array<string | null | undefined>,
  medTokens: string[],
): boolean {
  const rowTokens = rowTextFields.flatMap((t) => splitIngredientTokens(t));
  if (!rowTokens.length || !medTokens.length) return false;
  return medTokens.some((mt) =>
    rowTokens.some(
      (rt) => rt === mt || (mt.length >= 4 && rt.length >= 4 && (rt.includes(mt) || mt.includes(rt))),
    ),
  );
}

export function canonicalPairKey(keyA: string, keyB: string): string {
  const a = normalizeMedText(stripStrengthText(keyA)) || normalizeMedText(keyA);
  const b = normalizeMedText(stripStrengthText(keyB)) || normalizeMedText(keyB);
  return a <= b ? `${a}::${b}` : `${b}::${a}`;
}

export function normalizeSafetySeverity(raw?: string | null): SafetySeverity {
  const v = normalizeMedText(raw);
  if (v === 'major' || v === 'severe' || v === 'high' || v === 'contraindicated') return 'major';
  if (v === 'minor' || v === 'low') return 'minor';
  return 'moderate';
}

function formatMedWithGeneric(name: string, generic?: string | null): string {
  const cleanName = name.trim();
  const cleanGeneric = (generic || '').trim();
  if (!cleanGeneric) return cleanName;
  if (normalizeMedText(cleanGeneric) === normalizeMedText(cleanName)) return cleanName;
  return `${cleanName} (${cleanGeneric})`;
}

export function formatInteractionTitle(
  medA: string,
  medB: string,
  genericA?: string | null,
  genericB?: string | null,
): string {
  return `Possible interaction: ${formatMedWithGeneric(medA, genericA)} + ${formatMedWithGeneric(medB, genericB)}`;
}

export function formatInteractionToastDescription(finding: SafetyFinding): string {
  const parts: string[] = [];
  if (finding.description) parts.push(finding.description);
  if (finding.recommendation) parts.push(`Guidance: ${finding.recommendation}`);
  parts.push('You may review or continue if clinically appropriate.');
  return parts.join(' ');
}

export function mergeInteractionFindings(
  baseFindings: SafetyFinding[],
  extraFindings: SafetyFinding[],
): SafetyFinding[] {
  const seenInteractionPairs = new Set<string>();
  const out: SafetyFinding[] = [];

  for (const f of [...baseFindings, ...extraFindings]) {
    if (f.type === 'interaction') {
      const key =
        f.pairKey ||
        (f.medA && f.medB ? canonicalPairKey(f.genericA || f.medA, f.genericB || f.medB) : f.id);
      if (seenInteractionPairs.has(key)) continue;
      seenInteractionPairs.add(key);
    }
    out.push(f);
  }
  return out;
}

/**
 * Fallback parser for HTML-based prescription editors (e.g. PrescriptionGenerator)
 * when editing table rows in place without structured medication state.
 */
export function extractMedicationsFromPrescriptionHtml(
  html?: string | null,
): Array<{ name: string; generic_name?: string }> {
  if (!html || typeof DOMParser === 'undefined') return [];
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const firstTable = doc.querySelector('table');
    if (!firstTable) return [];
    const rows = Array.from(firstTable.querySelectorAll('tbody tr'));
    return rows
      .map((row) => {
        const cells = row.querySelectorAll('td');
        const medCell = cells[1];
        if (!medCell) return null;
        const primary = medCell.querySelector('strong')?.textContent?.trim() || '';
        const text = (medCell.textContent || '').trim();
        const name = primary || text.split('\n')[0]?.trim() || '';
        if (!name || name === '[Select Brand in Editor]') return null;
        const genericMatch = text.match(/Generic:\s*([^\n]+)/i);
        return {
          name,
          generic_name: genericMatch ? genericMatch[1].trim() : undefined,
        };
      })
      .filter((m): m is { name: string; generic_name: string | undefined } => Boolean(m));
  } catch {
    return [];
  }
}
