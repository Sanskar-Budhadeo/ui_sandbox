import { describe, expect, it } from 'vitest';
import { MASTER_IMPORTERS } from './masterImporters';
import { MASTER_REFERENCE_SOURCES } from '@/clinic-admin/lib/masterReferenceSources';

describe('master import specs', () => {
  const specs = Object.entries(MASTER_IMPORTERS);

  it('has at least one importer', () => {
    expect(specs.length).toBeGreaterThan(0);
  });

  it('gives every column a resolved field kind', () => {
    const missing: string[] = [];
    specs.forEach(([key, spec]) => {
      spec.columns.forEach((column) => {
        if (!column.field?.kind) missing.push(`${key}.${column.templateColumn}`);
      });
    });
    expect(missing).toEqual([]);
  });

  it('points every linked column at a reference list that can be loaded', () => {
    const unknown: string[] = [];
    specs.forEach(([key, spec]) => {
      spec.columns.forEach((column) => {
        if (column.field?.kind !== 'reference') return;
        const reference = column.field.reference;
        if (!reference || !MASTER_REFERENCE_SOURCES[reference]) {
          unknown.push(`${key}.${column.templateColumn} -> ${reference ?? 'none'}`);
        }
      });
    });
    expect(unknown).toEqual([]);
  });

  it('gives every fixed-choice column at least two options', () => {
    const broken: string[] = [];
    specs.forEach(([key, spec]) => {
      spec.columns.forEach((column) => {
        if (column.field?.kind !== 'select') return;
        if ((column.field.options ?? []).length < 2) {
          broken.push(`${key}.${column.templateColumn}`);
        }
      });
    });
    expect(broken).toEqual([]);
  });

  it('never writes a column header twice inside one tab', () => {
    specs.forEach(([key, spec]) => {
      const headers = spec.columns.map((c) => c.templateColumn.trim().toLowerCase());
      expect(new Set(headers).size, `duplicate header in ${key}`).toBe(headers.length);
    });
  });
});
