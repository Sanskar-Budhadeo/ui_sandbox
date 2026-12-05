/**
 * Generic, template-driven checks that run on every bulk upload before the
 * master's own rules. They catch the boring failures — a blank required cell, a
 * date typed as text, a branch name that does not exist — and say exactly which
 * column and row is wrong, so nobody has to read a database error later.
 */
import { MASTER_REFERENCE_SOURCES } from '@/clinic-admin/lib/masterReferenceSources';
import type { ColumnMapping, ValidationResult } from './BulkUploadDialog';

const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const key = (v: unknown) => norm(v).toLowerCase();

const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const BOOLEANS = new Set(['yes', 'no', 'true', 'false', 'y', 'n', '1', '0']);

const isValidDate = (value: string) => {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return !Number.isNaN(Date.parse(value));
  if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(value)) return true;
  return !Number.isNaN(Date.parse(value));
};

export type ReferenceLists = Record<string, Set<string>>;

/**
 * Loads the allowed values for every reference column in the template, keyed by
 * master name and compared case-insensitively.
 */
export async function loadReferenceLists(
  templateColumns: ColumnMapping[],
  clinicId: string | null
): Promise<ReferenceLists> {
  const masters = Array.from(
    new Set(
      templateColumns
        .map((c) => (c.field?.kind === 'reference' ? c.field.reference : undefined))
        .filter((m): m is string => !!m && !!MASTER_REFERENCE_SOURCES[m])
    )
  );
  const lists: ReferenceLists = {};
  await Promise.all(
    masters.map(async (master) => {
      try {
        const options = await MASTER_REFERENCE_SOURCES[master].load(clinicId);
        lists[master] = new Set(options.map((o) => key(o.value)));
      } catch {
        // A failed lookup must not block the upload — skip that column's check.
      }
    })
  );
  return lists;
}

export interface FieldIssue {
  column: string;
  message: string;
  severity: 'error' | 'warning';
}

/** Checks one mapped row against the template column specs. */
export function validateRowFields(
  row: Record<string, any>,
  templateColumns: ColumnMapping[],
  referenceLists: ReferenceLists
): FieldIssue[] {
  const issues: FieldIssue[] = [];

  for (const col of templateColumns) {
    const raw = row[col.templateColumn];
    const value = norm(raw);
    const field = col.field;

    if (!value) {
      if (col.required) {
        issues.push({
          column: col.templateColumn,
          message: `"${col.templateColumn}" is required.`,
          severity: 'error',
        });
      }
      continue;
    }

    switch (field?.kind) {
      case 'number':
        if (!Number.isFinite(Number(value.replace(/,/g, '')))) {
          issues.push({
            column: col.templateColumn,
            message: `"${col.templateColumn}" must be a number — found "${value}".`,
            severity: 'error',
          });
        }
        break;
      case 'date':
        if (!isValidDate(value)) {
          issues.push({
            column: col.templateColumn,
            message: `"${col.templateColumn}" must be a date (YYYY-MM-DD) — found "${value}".`,
            severity: 'error',
          });
        }
        break;
      case 'time':
        if (!TIME_RE.test(value)) {
          issues.push({
            column: col.templateColumn,
            message: `"${col.templateColumn}" must be a time in HH:MM — found "${value}".`,
            severity: 'error',
          });
        }
        break;
      case 'boolean':
        if (!BOOLEANS.has(key(value))) {
          issues.push({
            column: col.templateColumn,
            message: `"${col.templateColumn}" must be Yes or No — found "${value}".`,
            severity: 'error',
          });
        }
        break;
      case 'select': {
        const options = field.options ?? [];
        if (options.length && !options.some((o) => key(o) === key(value))) {
          issues.push({
            column: col.templateColumn,
            message: `"${col.templateColumn}" must be one of: ${options.join(', ')} — found "${value}".`,
            severity: 'error',
          });
        }
        break;
      }
      case 'reference': {
        const list = field.reference ? referenceLists[field.reference] : undefined;
        if (list && list.size && !list.has(key(value))) {
          issues.push({
            column: col.templateColumn,
            message: `"${value}" is not an existing ${
              MASTER_REFERENCE_SOURCES[field.reference!]?.label ?? field.reference
            } value — pick from the template dropdown or add it first.`,
            severity: 'error',
          });
        }
        break;
      }
      default:
        break;
    }
  }

  return issues;
}

/** Merges generic field issues into a master's own validation result. */
export function mergeFieldIssues(result: ValidationResult, issues: FieldIssue[]): ValidationResult {
  if (!issues.length) return result;
  const errors = issues.filter((i) => i.severity === 'error');
  const messages = issues.map((i) => i.message);
  const combined = [result.message, ...messages].filter(Boolean).join(' ');
  return {
    ...result,
    status: errors.length ? 'error' : result.status === 'error' ? 'error' : 'warning',
    message: combined,
  };
}
