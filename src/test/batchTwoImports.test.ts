import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
import { MASTER_IMPORTERS } from '@/components/bulk-upload/masterImporters';
import { clinicFormularyScope } from '@/lib/medicationScope';
import { ONBOARDING_CHECKLIST } from '@/shared/lib/onboarding/onboardingChecklist';
import { findItemForSheet } from '@/clinic-admin/lib/workbookSheetMatcher';
import { loadHistoricalCandidates, matchHistoricalPatient, parseHistoricalFilename } from '@/lib/patients/historicalPatientMatching';

beforeEach(() => mocks.from.mockReset());

describe('clinic catalog imports', () => {
  it('routes a lab workbook sheet to the registered catalog importer', () => {
    const item = findItemForSheet('32 Lab Tests', ONBOARDING_CHECKLIST.flatMap(group => group.items));
    expect(item?.importKey).toBe('lab_test');
    expect(item?.table).toBe('lab_test_catalog');
    expect(item?.importKey && MASTER_IMPORTERS[item.importKey]?.table).toBe('lab_test_catalog');
  });
  it('saves clinic medicines without assigning them to the uploading admin', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert });
    await MASTER_IMPORTERS.medicine.importData([{ 'Medicine Name': 'QA Cream' }], { clinicId: 'clinic-a', branchId: 'branch-a' });
    expect(mocks.from).toHaveBeenCalledWith('medications');
    expect(insert.mock.calls[0][0][0]).toMatchObject({ name: 'QA Cream', ...clinicFormularyScope('clinic-a', 'branch-a'), is_active: true });
    expect(insert.mock.calls[0][0][0].doctor_id).toBeNull();
  });
  it('imports a lab with blank optional category into the catalog, not procedures', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert });
    const result = await MASTER_IMPORTERS.lab_test.importData([{ 'Test Name': 'QA CBC', Category: '', 'TAT (Hours)': 24 }], { clinicId: 'clinic-a' });
    expect(result).toEqual({ success: 1, failed: 0 });
    expect(mocks.from).toHaveBeenCalledWith('lab_test_catalog');
    expect(insert.mock.calls[0][0][0]).toMatchObject({ clinic_id: 'clinic-a', test_name: 'QA CBC', category: 'pathology', turnaround_hours: 24 });
  });
  it('rejects labs without clinic context', async () => {
    await expect(MASTER_IMPORTERS.lab_test.importData([{ 'Test Name': 'CBC' }], {})).rejects.toThrow('Select a clinic');
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('counts a rejected lab row as failed instead of claiming success', async () => {
    mocks.from.mockReturnValue({ insert: vi.fn().mockResolvedValue({ error: { message: 'permission denied' } }) });
    expect(await MASTER_IMPORTERS.lab_test.importData([{ 'Test Name': 'CBC' }], { clinicId: 'clinic-a' })).toEqual({ success: 0, failed: 1 });
  });
});

describe('historical patient matching', () => {
  const patient = { id: 'p1', name: 'QA Patient', clinicPatientId: '24110200', patientCode: 'OLD-100' };
  it.each(['24110200.pdf', '24110200_2024-05-12.pdf', '24110200-2024-05-12.pdf', '24110200 2024-05-12.pdf'])('matches reported ID in %s', filename => {
    expect(matchHistoricalPatient(parseHistoricalFilename(filename).patientIdCode, [patient])?.id).toBe('p1');
  });
  it('retains legacy relationship codes', () => expect(matchHistoricalPatient('old100', [patient])?.id).toBe('p1'));
  it('does not assign ambiguous IDs', () => {
    expect(matchHistoricalPatient('24110200', [patient, { ...patient, id: 'p2' }])).toBeNull();
  });
  it('does not assign by partial name', () => expect(matchHistoricalPatient('QA Patient', [patient])).toBeNull());
  it('asks the server only for the file-name codes and matches the returned clinic patient', async () => {
    mocks.rpc.mockResolvedValue({ data: [{ id: 'p1000', name: 'QA Patient', clinic_patient_id: '24110200', patient_code: '' }], error: null });
    const patients = await loadHistoricalCandidates('clinic-a', ['24110200', '24110200', ' ']);
    expect(mocks.rpc).toHaveBeenCalledWith('match_historical_patient_codes', { p_clinic_id: 'clinic-a', p_codes: ['24110200'] });
    expect(matchHistoricalPatient('24110200', patients)?.id).toBe('p1000');
    expect(matchHistoricalPatient('GLOBAL-WRONG', patients)).toBeNull();
  });
  it('surfaces server match errors rather than presenting everyone as unmatched', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Denied') });
    await expect(loadHistoricalCandidates('clinic-a', ['X1'])).rejects.toThrow('Denied');
  });
});
