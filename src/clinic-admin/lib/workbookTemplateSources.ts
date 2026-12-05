/**
 * Bridges the onboarding checklist to the ExcelJS template writer: resolves the
 * live per-clinic option lists for every linked column and turns checklist
 * items into workbook tabs whose dropdowns point at each other.
 */
import { MASTER_IMPORTERS, type ColumnMapping } from '@/components/bulk-upload';
import {
  downloadTemplateWorkbook,
  safeSheetName,
  type ReferenceLists,
  type TemplateSheetSpec,
} from '@/components/bulk-upload/excelTemplate';
import { MASTER_REFERENCE_SOURCES } from './masterReferenceSources';
import { minimalColumnsFor } from './masterEnrichment';
import {
  loadPrefillRows,
  PREFILL_NOTES_COLUMN,
  REFERENCE_ID_COLUMN,
  type PrefilledSheetRows,
} from './workbookPrefill';
import type { ChecklistItem } from './onboardingChecklist';

/** Reference key → checklist item that is the source of those values. */
export const referenceForItemId = (itemId: string): string | undefined =>
  Object.entries(MASTER_REFERENCE_SOURCES).find(
    ([, source]) => source.dependsOnItemId === itemId
  )?.[0];

/** Loads the existing values for each reference key, scoped to the clinic. */
export async function loadReferenceLists(
  clinicId: string | null,
  references: string[]
): Promise<ReferenceLists> {
  const lists: ReferenceLists = {};
  await Promise.all(
    references.map(async (reference) => {
      const source = MASTER_REFERENCE_SOURCES[reference];
      if (!source) return;
      try {
        const options = await source.load(clinicId);
        lists[reference] = options.map((o) => o.value).filter(Boolean);
      } catch (err) {
        console.error(`[workbook-template] ${reference} list failed`, err);
        lists[reference] = [];
      }
    })
  );
  return lists;
}

const referencesIn = (columns: ColumnMapping[]) =>
  columns
    .map((c) => (c.field?.kind === 'reference' ? c.field.reference : undefined))
    .filter((r): r is string => !!r);

/** Sheet name that the importer's sheet matcher can still route. */
const sheetNameFor = (item: ChecklistItem) =>
  item.label.length <= 31 ? safeSheetName(item.label) : safeSheetName(item.id);

/**
 * Turns checklist items with a wired importer into workbook tabs.
 * `minimal` trims masters with a hand-over-friendly short column set (e.g.
 * pharmacy products: name, brand, unit) — the rest is completed by AI enrichment.
 */
export function templateSheetsForItems(
  items: ChecklistItem[],
  options: { minimal?: boolean } = {}
): TemplateSheetSpec[] {
  return items
    .filter((i) => !!i.importKey && !!MASTER_IMPORTERS[i.importKey!])
    .map((item) => {
      const spec = MASTER_IMPORTERS[item.importKey!];
      return {
        name: sheetNameFor(item),
        label: item.label,
        columns: options.minimal
          ? minimalColumnsFor(item.importKey!, spec.columns)
          : spec.columns,
        providesReference: referenceForItemId(item.id),
      };
    });
}

/** What the download actually contained, so the UI can report it honestly. */
export interface WorkbookDownloadSummary {
  /** Total pre-filled guide rows written across every tab. */
  prefilledRows: number;
  clinicRows: number;
  globalRows: number;
  /** Tabs with no data at all — nothing exists to export yet. */
  emptySheets: string[];
  /** Linked cells blank because the source record has nothing assigned. */
  unassignedCells: number;
  /** Linked cells whose id could not be resolved to a label (a real defect). */
  unresolved: Array<{ sheet: string; columns: string[]; cells: number }>;
}

/**
 * Downloads a fill-in workbook for one or many checklist items.
 *
 * By default it is pre-filled with the clinic's existing rows and the
 * platform's global masters (with their reference ids) so the tabs are never
 * blank. Pass `{ prefill: false }` for a clean, empty template that still
 * carries the dropdowns and the guide tab.
 */
export async function downloadChecklistWorkbook(
  items: ChecklistItem[],
  clinicId: string | null,
  fileLabel: string,
  options: { prefill?: boolean; minimal?: boolean } = {}
): Promise<WorkbookDownloadSummary> {
  const withPrefillData = options.prefill !== false;
  const sheets = templateSheetsForItems(items, { minimal: options.minimal });
  if (!sheets.length) throw new Error('No importable master in this selection.');
  const importable = items.filter((i) => !!i.importKey && !!MASTER_IMPORTERS[i.importKey!]);

  const references = Array.from(new Set(sheets.flatMap((s) => referencesIn(s.columns))));
  const [lists, prefill] = await Promise.all([
    loadReferenceLists(clinicId, references),
    withPrefillData
      ? loadPrefillRows(
          importable.map((item, index) => ({
            item,
            sheetName: sheets[index].name,
            columns: sheets[index].columns,
          })),
          clinicId
        ).catch((err) => {
          console.error('[workbook-template] prefill failed', err);
          return {} as Record<string, PrefilledSheetRows>;
        })
      : Promise.resolve({} as Record<string, PrefilledSheetRows>),
  ]);


  const withPrefill = sheets.map((sheet) => {
    const rows = prefill[sheet.name]?.rows ?? [];
    return rows.length
      ? {
          ...sheet,
          prefillRows: rows,
          prefillExtraColumns: [REFERENCE_ID_COLUMN, PREFILL_NOTES_COLUMN],
        }
      : sheet;
  });

  await downloadTemplateWorkbook(withPrefill, lists, fileLabel, {
    includeSample: sheets.length === 1,
  });

  const summary: WorkbookDownloadSummary = {
    prefilledRows: 0,
    clinicRows: 0,
    globalRows: 0,
    emptySheets: [],
    unassignedCells: 0,
    unresolved: [],
  };
  sheets.forEach((sheet) => {
    const stats = prefill[sheet.name];
    summary.prefilledRows += stats?.rows.length ?? 0;
    summary.clinicRows += stats?.clinicRows ?? 0;
    summary.globalRows += stats?.globalRows ?? 0;
    summary.unassignedCells += stats?.unassignedCells ?? 0;
    if (withPrefillData && !(stats?.rows.length ?? 0)) summary.emptySheets.push(sheet.label);
    if (stats?.unresolvedCells) {
      summary.unresolved.push({
        sheet: sheet.label,
        columns: stats.unresolvedColumns,
        cells: stats.unresolvedCells,
      });
    }
  });
  return summary;
}
