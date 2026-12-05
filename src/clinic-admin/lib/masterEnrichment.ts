/**
 * AI enrichment for uploaded master rows.
 *
 * The model may only fill blanks and normalise values, and only against the
 * clinic's own option lists. Patient and clinic identity masters are excluded
 * on purpose — those are imported exactly as handed over.
 */
import { supabase } from '@/integrations/supabase/client';
import type { ColumnMapping } from '@/components/bulk-upload';
import type { MasterImportKey } from '@/components/bulk-upload';
import { MASTER_REFERENCE_SOURCES } from './masterReferenceSources';

/** Masters that must never be touched by AI (identity / patient data). */
export const ENRICHMENT_EXCLUDED_KEYS: string[] = [
  'patient',
  'patient_master',
  'patient_opening_balance',
  'patient_clinical_note',
  'clinic',
  'clinic_profile',
  'clinic_branch',
  'doctor_profile',
];

export const isEnrichable = (key?: string | null): boolean =>
  !!key && !ENRICHMENT_EXCLUDED_KEYS.includes(key);

/** Columns AI must never fill: money, identifiers, dates of birth. */
const MONEY_HINTS = [
  'mrp', 'price', 'fee', 'amount', 'cost', 'rate ', 'salary', 'balance', 'discount',
];
const IDENTITY_HINTS = ['email', 'phone', 'mobile', 'licence', 'license', 'aadhaar', 'dob', 'date of birth'];

export const isMoneyColumn = (column: string) => {
  const c = column.toLowerCase();
  return MONEY_HINTS.some((h) => c.includes(h.trim()));
};

const isIdentityColumn = (column: string) => {
  const c = column.toLowerCase();
  return IDENTITY_HINTS.some((h) => c.includes(h));
};

/**
 * Simplified column sets for masters whose full template is unrealistic for a
 * clinic to hand over. The rest of the columns are completed by AI enrichment.
 */
export const MINIMAL_MASTER_COLUMNS: Partial<Record<MasterImportKey, string[]>> = {
  inventory_item: ['Item Name', 'Brand', 'Unit Of Measure', 'Pack Size', 'MRP'],
  medicine: ['Medicine Name', 'Brand', 'Strength', 'Form'],
};

/** Trims a master's template columns down to its minimal hand-over set. */
export const minimalColumnsFor = (
  key: MasterImportKey,
  columns: ColumnMapping[]
): ColumnMapping[] => {
  const wanted = MINIMAL_MASTER_COLUMNS[key];
  if (!wanted) return columns;
  const canon = (s: string) => s.toLowerCase().replace(/[\s_*]+/g, '');
  const keep = new Set(wanted.map(canon));
  const kept = columns.filter((c) => keep.has(canon(c.templateColumn)));
  return kept.length ? kept.map((c) => ({ ...c, required: canon(c.templateColumn) === canon(wanted[0]) })) : columns;
};

export interface EnrichmentSuggestion {
  index: number;
  values: Record<string, string>;
  confidence: number | null;
  reason: string;
}

/** Builds the column brief (with the clinic's live option lists) for one master. */
export async function buildEnrichmentColumns(
  columns: ColumnMapping[],
  clinicId: string | null
) {
  return Promise.all(
    columns.map(async (col) => {
      let options: string[] | undefined = col.field?.options;
      if (!options && col.field?.kind === 'reference' && col.field.reference) {
        const source = MASTER_REFERENCE_SOURCES[col.field.reference];
        if (source) {
          try {
            options = (await source.load(clinicId)).map((o) => o.value).filter(Boolean).slice(0, 60);
          } catch {
            options = undefined;
          }
        }
      }
      return {
        name: col.templateColumn,
        required: col.required,
        description: col.description,
        options,
        money: isMoneyColumn(col.templateColumn) || isIdentityColumn(col.templateColumn),
      };
    })
  );
}

const BATCH = 60;

/**
 * Sends rows to the enrichment function in batches and returns one suggestion
 * per row index. Money and identity columns are stripped server- and client-side.
 */
export async function enrichMasterRows(params: {
  masterLabel: string;
  masterKey: string;
  columns: ColumnMapping[];
  rows: Record<string, any>[];
  clinicId: string | null;
  clinicName?: string | null;
}): Promise<EnrichmentSuggestion[]> {
  const { masterLabel, masterKey, columns, rows, clinicId, clinicName } = params;
  if (!isEnrichable(masterKey)) return [];
  const columnBrief = await buildEnrichmentColumns(columns, clinicId);
  const blocked = new Set(columnBrief.filter((c) => c.money).map((c) => c.name));

  const out: EnrichmentSuggestion[] = [];
  for (let start = 0; start < rows.length; start += BATCH) {
    const slice = rows.slice(start, start + BATCH);
    const { data, error } = await supabase.functions.invoke('ai-enrich-master-rows', {
      body: {
        master_key: masterKey,
        master_label: masterLabel,
        columns: columnBrief,
        rows: slice,
        clinic_context: { clinic_name: clinicName || '', country: 'India' },
      },
    });
    if (error) throw error;
    if ((data as any)?.error) throw new Error((data as any).error);
    ((data as any)?.rows ?? []).forEach((r: EnrichmentSuggestion) => {
      const values: Record<string, string> = {};
      Object.entries(r.values ?? {}).forEach(([k, v]) => {
        if (!blocked.has(k) && String(v ?? '').trim()) values[k] = String(v).trim();
      });
      out.push({ ...r, values, index: start + (r.index ?? 0) });
    });
  }
  return out;
}
