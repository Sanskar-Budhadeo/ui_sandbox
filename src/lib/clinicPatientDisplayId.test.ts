import { describe, it, expect } from 'vitest';
import { clinicPatientDisplayId } from './clinicPatientDisplayId';

describe('clinicPatientDisplayId (KAN-141)', () => {
  it('registry shows the clinic-assigned ID the profile shows, not the auto code', () => {
    expect(clinicPatientDisplayId({ clinic_patient_id: '25080154', patient_code: '26099828' })).toBe('25080154');
  });
  it('falls back to the auto code when no clinic ID was assigned', () => {
    expect(clinicPatientDisplayId({ clinic_patient_id: null, patient_code: '26097882' })).toBe('26097882');
  });
});
