import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { invalidPatientWorkbook } from './patientImportExport';
import { checkReplacementId, deduplicatePatientRows, type ExistingClinicPatientIndex, type ClassifiedPatientRow } from './patientImportDeduplicator';

const index: ExistingClinicPatientIndex = { existingPatientIds: new Map(), existingPhones: new Map(), existingEmails: new Map() };
const row = (n: number, status: ClassifiedPatientRow['status']): ClassifiedPatientRow => ({ index: n, name: `Patient ${n}`, clinicPatientId: 'DUP1', phone: '9000000001', birthDate: '1990-01-01', status, statusReason: `Repeated ID in rows 2, 3`, action: status === 'invalid' ? 'skip' : 'create' });

describe('invalid patient export and corrections', () => {
  it('exports every invalid row with its reason, sheet row and source columns, excluding ready rows', () => {
    const workbook = invalidPatientWorkbook([row(2, 'invalid'), row(3, 'invalid'), row(4, 'ready')], [{ Notes: 'original 1' }, { Notes: 'original 2' }, { Notes: 'ready' }]);
    const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const decoded = XLSX.read(bytes, { type: 'array' });
    const exported = XLSX.utils.sheet_to_json(decoded.Sheets['Invalid Data']);
    expect(exported).toHaveLength(2);
    expect(exported[0]).toMatchObject({ 'Sheet Row': 2, 'Why invalid?': 'Repeated ID in rows 2, 3', Notes: 'original 1', 'Clinic Patient ID': 'DUP1' });
    expect(exported[1]).toMatchObject({ 'Sheet Row': 3, Notes: 'original 2' });
  });
  it('keeps all repeated sheet IDs invalid when rechecking after contact corrections', () => {
    const result = deduplicatePatientRows([row(2, 'invalid'), row(3, 'invalid')], index, { requireBirthDate: true });
    expect(result.classified.map((r) => r.status)).toEqual(['invalid', 'invalid']);
    expect(result.summary.ready).toBe(0);
  });
  it('rejects colliding bulk replacement IDs before applying them', () => {
    const proposed = [{ ...row(2, 'id_conflict'), clinicPatientId: 'NEW1' }, { ...row(3, 'id_conflict'), clinicPatientId: 'new1' }];
    expect(checkReplacementId('NEW1', 2, proposed, index)).toMatch(/row 3/);
    expect(checkReplacementId('OTHER', 2, proposed, index)).toBeNull();
  });
});