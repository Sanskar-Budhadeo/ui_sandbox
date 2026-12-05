/**
 * Turns a clinic patient-ID pattern (e.g. "{YY}{MM}{SEQ:4}") into a checker,
 * so imported Excel IDs that don't follow the clinic format can be flagged for review.
 */
export function patientIdPatternToRegex(pattern?: string | null): RegExp | null {
  if (!pattern || !pattern.trim()) return null;
  let src = '';
  const re = /\{(YYYY|YY|MM|DD|CLINIC_CODE|BRANCH_CODE|LANG|SEQ:(\d+))\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pattern))) {
    src += pattern.slice(last, m.index).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const t = m[1];
    if (t === 'YYYY') src += '\\d{4}';
    else if (t === 'YY' || t === 'MM' || t === 'DD') src += '\\d{2}';
    else if (t === 'LANG') src += '[A-Za-z]?';
    else if (t === 'CLINIC_CODE' || t === 'BRANCH_CODE') src += '[A-Za-z0-9]*';
    else src += `\\d{${Math.max(1, Number(m[2]))},}`;
    last = m.index + m[0].length;
  }
  src += pattern.slice(last).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${src}$`, 'i');
}

export function matchesPatientIdFormat(id: string | null | undefined, pattern?: string | null): boolean {
  const value = (id || '').trim();
  if (!value) return true;
  const rx = patientIdPatternToRegex(pattern);
  return rx ? rx.test(value) : true;
}
