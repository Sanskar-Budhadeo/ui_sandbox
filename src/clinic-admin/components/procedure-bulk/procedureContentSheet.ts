import * as XLSX from 'xlsx';

export type ContentKind = 'intake' | 'consent' | 'pre' | 'post';
export const ALL_KINDS: ContentKind[] = ['intake', 'consent', 'pre', 'post'];
export const KIND_HEADER: Record<ContentKind, string> = {
  intake: 'Intake Form (Patient Questionnaire)', consent: 'Informed Consent Form',
  pre: 'Pre-Procedure Care Instructions', post: 'Post-Procedure Care Instructions',
};
export const DAY_HEADER = { pre: 'Pre-care Days Before', post: 'Post-care Days After' } as const;
/** When the sheet gives no timing: pre-care goes 1 day before, post-care the same day after completion. */
export const DEFAULT_DAYS = { pre: 1, post: 0 } as const;

export interface SheetProcedure { id: string; procedure_name: string; procedure_category: string | null }
export interface ParsedRow {
  rowNo: number; procedure_id: string | null; name: string;
  texts: Partial<Record<ContentKind, string>>; days: { pre: number[]; post: number[] }; issue?: string;
}

export function columnsFor(kinds: ContentKind[]): string[] {
  const cols = ['Procedure ID', 'Category', 'Procedure Name'];
  kinds.forEach(k => { if (k === 'pre' || k === 'post') cols.push(DAY_HEADER[k]); cols.push(KIND_HEADER[k]); });
  return cols;
}

export type Existing = Record<string, Partial<Record<ContentKind, string>> & { preDays?: number[]; postDays?: number[] }>;

export function buildTemplate(procs: SheetProcedure[], existing: Existing = {}, kinds: ContentKind[] = ALL_KINDS) {
  const head = columnsFor(kinds);
  const rows = procs.map(p => {
    const e = existing[p.id] || {};
    const r: (string | number)[] = [p.id, p.procedure_category || '', p.procedure_name];
    kinds.forEach(k => {
      if (k === 'pre') r.push((e.preDays?.length ? e.preDays : [DEFAULT_DAYS.pre]).join(','));
      if (k === 'post') r.push((e.postDays?.length ? e.postDays : [DEFAULT_DAYS.post]).join(','));
      r.push(e[k] || '');
    });
    return r;
  });
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws['!cols'] = head.map((h, i) => ({ wch: i === 0 ? 38 : h.includes('Days') ? 12 : i < 3 ? 26 : 55 }));
  const help = XLSX.utils.aoa_to_sheet([
    ['How to fill'],
    ['Do not change Procedure ID. Leave a cell blank to keep what is already saved.'],
    ['Intake: list questions, one per line (e.g. "Are you pregnant? Yes/No", "Have you undergone cosmetic procedures in last 3 months? Yes/No - if yes specify"). You can also include declaration text and signature requirements.'],
    ['Consent: paste your consent text; it will be split into clear sections.'],
    ['Days Before / Days After: one or more numbers separated by commas, e.g. 2,1 or 0,1,3.'],
    ['If left blank: pre-care is sent 1 day before; post-care the same day after the procedure is completed.'],
    ['After upload, everything is formatted and shown for review before saving.'],
  ]);
  help['!cols'] = [{ wch: 100 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Procedures');
  XLSX.utils.book_append_sheet(wb, help, 'Instructions');
  return wb;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export function parseDays(v: string, fallback: number): number[] {
  const n = [...new Set(String(v).split(/[,;\s/]+/).map(x => Math.abs(parseInt(x, 10))).filter(x => Number.isFinite(x) && x <= 365))];
  return n.length ? n : [fallback];
}

/** Reads columns by header name; matches rows to this clinic's procedures by ID, then exact name. */
export function parseSheet(matrix: unknown[][], procs: SheetProcedure[], kinds: ContentKind[] = ALL_KINDS): ParsedRow[] {
  const head = (matrix[0] || []).map(h => norm(String(h ?? '')));
  const col = (name: string, fb: number) => { const i = head.indexOf(norm(name)); return i >= 0 ? i : fb; };
  const fixed = columnsFor(kinds);
  const idC = col('Procedure ID', 0), nameC = col('Procedure Name', 2);
  const kindC = Object.fromEntries(kinds.map(k => [k, col(KIND_HEADER[k], fixed.indexOf(KIND_HEADER[k]))])) as Record<ContentKind, number>;
  const dayC = { pre: head.indexOf(norm(DAY_HEADER.pre)), post: head.indexOf(norm(DAY_HEADER.post)) };
  const byId = new Map(procs.map(p => [p.id, p]));
  const byName = new Map<string, SheetProcedure[]>();
  procs.forEach(p => { const k = norm(p.procedure_name); byName.set(k, [...(byName.get(k) || []), p]); });
  const seen = new Set<string>();
  const out: ParsedRow[] = [];
  matrix.slice(1).forEach((r, i) => {
    const cell = (c: number) => (c < 0 ? '' : String(r?.[c] ?? '').trim());
    const texts: Partial<Record<ContentKind, string>> = {};
    kinds.forEach(k => { const v = cell(kindC[k]); if (v) texts[k] = v; });
    const name = cell(nameC);
    if (!cell(idC) && !name && !Object.keys(texts).length) return;
    let p = byId.get(cell(idC));
    let issue: string | undefined;
    if (!p && name) {
      const m = byName.get(norm(name)) || [];
      if (m.length === 1) p = m[0]; else if (m.length > 1) issue = 'Several procedures share this name – use the ID';
    }
    if (!p && !issue) issue = 'Procedure not found in this clinic';
    if (p && seen.has(p.id)) { issue = 'Duplicate row for this procedure'; p = undefined; }
    if (p) seen.add(p.id);
    if (p && !Object.keys(texts).length) issue = 'Nothing filled';
    out.push({ rowNo: i + 2, procedure_id: p?.id ?? null, name: p?.procedure_name || name, texts, issue,
      days: { pre: parseDays(cell(dayC.pre), DEFAULT_DAYS.pre), post: parseDays(cell(dayC.post), DEFAULT_DAYS.post) } });
  });
  return out;
}
