import { describe, it, expect } from 'vitest';
import { autoMatchHeaders } from './ExcelColumnMapper';
import { PATIENT_IMPORT_FIELDS } from './patientImportUtils';

describe('patient import column matching', () => {
  it('never reads a referral name column as the patient name', () => {
    const m = autoMatchHeaders(['Referred By Name', 'Patient Name', 'Mobile'], PATIENT_IMPORT_FIELDS as any);
    expect(m.patientName).toBe('Patient Name');
  });
  it('a sheet with only a referral name column leaves the patient name unmapped', () => {
    const m = autoMatchHeaders(['Ref Patient Name', 'Mobile'], PATIENT_IMPORT_FIELDS as any);
    expect(m.patientName).toBeUndefined();
    expect(m.referredByPatient).toBe('Ref Patient Name');
  });
  it('maps referring doctor column separately', () => {
    const m = autoMatchHeaders(['Name', 'Phone', 'Referred By Doctor'], PATIENT_IMPORT_FIELDS as any);
    expect(m.referredByDoctor).toBe('Referred By Doctor');
    expect(m.patientName).toBe('Name');
  });
});
