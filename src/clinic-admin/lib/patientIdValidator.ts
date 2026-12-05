export type IdStatus = 'valid' | 'mismatch' | 'missing';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Compile a clinic patient-ID pattern (e.g. {YY}{MM}{SEQ:4}) into a strict regex. */
export function compilePattern(pattern: string, ctx: { clinicCode?: string | null; branchCodes?: string[] } = {}): RegExp {
  const src = pattern || '{YY}{MM}{SEQ:4}';
  let out = '';
  let i = 0;
  let hasSeq = false;
  while (i < src.length) {
    const m = src.slice(i).match(/^\{([A-Z_]+)(?::(\d+))?\}/);
    if (!m) { out += esc(src[i]); i++; continue; }
    const [whole, tok, n] = m;
    switch (tok) {
      case 'YY': out += '\\d{2}'; break;
      case 'YYYY': out += '\\d{4}'; break;
      case 'MM': out += '(0[1-9]|1[0-2])'; break;
      case 'DD': out += '(0[1-9]|[12]\\d|3[01])'; break;
      case 'CLINIC_CODE': out += ctx.clinicCode ? esc(ctx.clinicCode) : '[A-Za-z0-9]*'; break;
      case 'BRANCH_CODE': out += ctx.branchCodes?.length ? `(${ctx.branchCodes.map(esc).join('|')})` : '[A-Za-z0-9]*'; break;
      case 'LANG': out += '[A-Z]?'; break;
      case 'SEQ': out += n ? `\\d{${n},}` : '\\d+'; hasSeq = true; break;
      default: out += esc(whole);
    }
    i += whole.length;
  }
  if (!hasSeq) out += '\\d+';
  return new RegExp(`^${out}$`, 'i');
}

export function classifyId(id: string | null | undefined, re: RegExp): IdStatus {
  if (!id || !id.trim()) return 'missing';
  return re.test(id.trim()) ? 'valid' : 'mismatch';
}
