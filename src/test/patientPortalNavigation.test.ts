import { describe, expect, it } from 'vitest';
import { patientCaseSheetBase, patientProfileBase } from '@/lib/patientProfilePath';

describe('patient portal navigation', () => {
  it('keeps admin profiles and case sheets inside the admin portal', () => {
    expect(patientProfileBase('/clinic-admin/patients')).toBe('/clinic-admin/patient-profile');
    expect(patientCaseSheetBase('/clinic-admin/patient-profile/patient-A')).toBe('/clinic-admin/case-sheet');
    expect(patientProfileBase('/clinic-admin/case-sheet/patient-A')).toBe('/clinic-admin/patient-profile');
  });
  it('keeps reception profiles and case sheets inside the staff portal', () => {
    expect(patientProfileBase('/staff/patients')).toBe('/staff/patient-profile');
    expect(patientCaseSheetBase('/staff/patient-profile/patient-A')).toBe('/staff/case-sheet');
  });
  it('preserves doctor case-sheet navigation', () => {
    expect(patientCaseSheetBase('/doctor/patient/patient-A')).toBe('/doctor/case-sheet');
  });
});