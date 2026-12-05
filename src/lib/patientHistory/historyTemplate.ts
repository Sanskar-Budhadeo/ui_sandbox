export type HistoryColumnKey =
  | 'timeline' | 'complaints' | 'medicines' | 'remarks' | 'treatment' | 'plan' | 'financial';

export interface HistoryColumnDef { key: HistoryColumnKey; label: string }

export const HISTORY_COLUMNS: HistoryColumnDef[] = [
  { key: 'timeline', label: 'Patient Timeline' },
  { key: 'complaints', label: 'Chief Complaints' },
  { key: 'medicines', label: 'Medicines' },
  { key: 'remarks', label: "Doctor's Remarks" },
  { key: 'treatment', label: 'Treatment' },
  { key: 'plan', label: 'Treatment Plan' },
  { key: 'financial', label: 'Financial Overview' },
];

export interface HistoryTemplate {
  columns: HistoryColumnKey[];
  labels?: Partial<Record<HistoryColumnKey, string>>;
}

export const DEFAULT_HISTORY_TEMPLATE: HistoryTemplate = { columns: HISTORY_COLUMNS.map((c) => c.key) };

/** Clinic template wins; unknown keys dropped; empty falls back to default. */
export function resolveHistoryTemplate(raw: unknown): HistoryTemplate {
  const t = raw as HistoryTemplate | null | undefined;
  const valid = new Set(HISTORY_COLUMNS.map((c) => c.key));
  const cols = Array.isArray(t?.columns) ? t!.columns.filter((k) => valid.has(k)) : [];
  return { columns: cols.length ? cols : DEFAULT_HISTORY_TEMPLATE.columns, labels: t?.labels || {} };
}

export const columnLabel = (t: HistoryTemplate, k: HistoryColumnKey) =>
  t.labels?.[k] || HISTORY_COLUMNS.find((c) => c.key === k)!.label;
