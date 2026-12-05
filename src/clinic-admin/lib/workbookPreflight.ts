/**
 * Referential-integrity preflight for the multi-tab onboarding workbook.
 *
 * The Excel template never carries database ids: linked columns hold the human
 * value (procedure name, category name, doctor email) and the importer resolves
 * it to an id. This check runs *before* anything is written so a wrong parent
 * name is reported once, with the closest match, instead of failing row by row.
 */
import { MASTER_IMPORTERS, type ColumnMapping } from '@/components/bulk-upload';
import { supabase } from '@/integrations/supabase/client';
import { MASTER_REFERENCE_SOURCES } from './masterReferenceSources';
import type { ChecklistItem } from './onboardingChecklist';
import { referenceForItemId } from './workbookTemplateSources';

export interface LinkIssue {
  sheet: string;
  itemId: string;
  column: string;
  reference: string;
  value: string;
  rows: number[];
  suggestion?: string;
  /** Parent checklist item that should hold this value. */
  parentItemId?: string;
  /** True when a missing parent of this kind can be created automatically. */
  creatable: boolean;
}

export interface PreflightResult {
  issues: LinkIssue[];
  /** Sheet names that have at least one unresolved link. */
  blockedSheets: string[];
}

/** Simple list masters that can be created on the fly during preflight. */
const AUTO_CREATABLE: Record<string, { table: string; column: string }> = {
  treatment_category: { table: 'treatment_categories', column: 'category_name' },
  procedure_type: { table: 'procedure_types', column: 'type_name' },
  product_category: { table: 'product_categories', column: 'category_name' },
  brand: { table: 'brands', column: 'brand_name' },
  storage_location: { table: 'storage_locations', column: 'location_name' },
};

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** Cheap similarity used only to suggest "did you mean" values. */
const similarity = (a: string, b: string): number => {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.9;
  const set = new Set(a.split(''));
  const shared = b.split('').filter((c) => set.has(c)).length;
  return shared / Math.max(a.length, b.length);
};

const closestMatch = (value: string, options: string[]): string | undefined => {
  let best: { value: string; score: number } | null = null;
  options.forEach((option) => {
    const score = similarity(norm(value), norm(option));
    if (!best || score > best.score) best = { value: option, score };
  });
  return best && best.score >= 0.5 ? best.value : undefined;
};

const referenceColumns = (columns: ColumnMapping[]) =>
  columns
    .map((c) =>
      c.field?.kind === 'reference' && c.field.reference
        ? { column: c.templateColumn, reference: c.field.reference }
        : null
    )
    .filter((c): c is { column: string; reference: string } => !!c);

export interface PreflightSheet {
  sheet: string;
  item: ChecklistItem;
  rows: Record<string, any>[];
}

/**
 * Resolves every linked column of every sheet against the database *and* the
 * rows present in the workbook itself (a category typed on its own tab counts
 * as existing, because that tab imports first).
 */
export async function runWorkbookPreflight(
  sheets: PreflightSheet[],
  clinicId: string
): Promise<PreflightResult> {
  const references = Array.from(
    new Set(sheets.flatMap((s) => referenceColumns(s.item.importKey ? MASTER_IMPORTERS[s.item.importKey].columns : []).map((r) => r.reference)))
  );

  // Existing values per reference, from the database.
  const known = new Map<string, Set<string>>();
  const knownOriginals = new Map<string, string[]>();
  await Promise.all(
    references.map(async (reference) => {
      const source = MASTER_REFERENCE_SOURCES[reference];
      const values = source ? (await source.load(clinicId)).map((o) => o.value) : [];
      known.set(reference, new Set(values.map(norm)));
      knownOriginals.set(reference, values);
    })
  );

  // Values supplied by the workbook itself (the tab that owns that master).
  sheets.forEach((s) => {
    const provides = referenceForItemId(s.item.id);
    if (!provides) return;
    const spec = s.item.importKey ? MASTER_IMPORTERS[s.item.importKey] : undefined;
    if (!spec) return;
    const keyColumn =
      spec.columns.find((c) => c.required)?.templateColumn ?? spec.columns[0]?.templateColumn;
    if (!keyColumn) return;
    const set = known.get(provides) ?? new Set<string>();
    const originals = knownOriginals.get(provides) ?? [];
    s.rows.forEach((row) => {
      const value = String(row[keyColumn] ?? '').trim();
      if (!value) return;
      set.add(norm(value));
      originals.push(value);
    });
    known.set(provides, set);
    knownOriginals.set(provides, originals);
  });

  const issues: LinkIssue[] = [];
  sheets.forEach((s) => {
    const spec = s.item.importKey ? MASTER_IMPORTERS[s.item.importKey] : undefined;
    if (!spec) return;
    referenceColumns(spec.columns).forEach(({ column, reference }) => {
      const set = known.get(reference) ?? new Set<string>();
      const grouped = new Map<string, number[]>();
      s.rows.forEach((row, index) => {
        const raw = String(row[column] ?? '').trim();
        if (!raw) return;
        if (set.has(norm(raw))) return;
        const list = grouped.get(raw) ?? [];
        list.push(index + 2); // +2 → header row + 1-based
        grouped.set(raw, list);
      });
      grouped.forEach((rows, value) => {
        issues.push({
          sheet: s.sheet,
          itemId: s.item.id,
          column,
          reference,
          value,
          rows,
          suggestion: closestMatch(value, knownOriginals.get(reference) ?? []),
          parentItemId: MASTER_REFERENCE_SOURCES[reference]?.dependsOnItemId,
          creatable: !!AUTO_CREATABLE[reference],
        });
      });
    });
  });

  return {
    issues,
    blockedSheets: Array.from(new Set(issues.map((i) => i.sheet))),
  };
}

/**
 * Creates the missing parent records for issues whose reference is a simple
 * list master, so the child tabs can import in the same run.
 */
export async function createMissingParents(
  issues: LinkIssue[],
  clinicId: string
): Promise<{ created: number; failed: string[] }> {
  const failed: string[] = [];
  let created = 0;

  const byReference = new Map<string, Set<string>>();
  issues
    .filter((i) => i.creatable)
    .forEach((i) => {
      const set = byReference.get(i.reference) ?? new Set<string>();
      set.add(i.value);
      byReference.set(i.reference, set);
    });

  for (const [reference, values] of byReference) {
    const target = AUTO_CREATABLE[reference];
    if (!target) continue;
    const rows = Array.from(values).map((value) => ({
      clinic_id: clinicId,
      [target.column]: value,
      is_active: true,
    }));
    const { error } = await supabase.from(target.table as any).insert(rows as any);
    if (error) failed.push(`${reference}: ${error.message}`);
    else created += rows.length;
  }

  return { created, failed };
}
