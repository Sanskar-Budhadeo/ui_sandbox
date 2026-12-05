import { describe, expect, it } from 'vitest';
import {
  applyClinicDefaultsToSuggestion,
  buildLastMedicationSettingsRows,
  mergeWithExistingClinicDefaults,
} from '@/lib/prescriptions/lastMedicationSettings';

describe('lastMedicationSettings', () => {
  it('extracts all 6 prescription fields and deduplicates by medicine_key', () => {
    const rows = buildLastMedicationSettingsRows(
      [
        {
          name: 'ALLEGRA 180',
          dosage: '1 tablet',
          frequency: '0-0-1',
          frequency_label: 'Night',
          timing: 'After food',
          duration: '14 days',
          application_method: 'Oral',
          instructions: 'Take at bedtime',
        },
        { name: '   ' },
      ],
      'clinic-1',
    );

    expect(rows).toEqual([
      {
        clinic_id: 'clinic-1',
        medicine_key: 'allegra 180',
        medicine_name: 'ALLEGRA 180',
        default_dosage: '1 tablet',
        default_frequency: '0-0-1',
        default_frequency_label: 'Night',
        default_timing: 'After food',
        default_duration: '14 days',
        default_application_method: 'Oral',
        default_instructions: 'Take at bedtime',
        default_precautions: null,
      },
    ]);
  });

  it('updates saved settings when fields are changed or cleared on a subsequent prescription', () => {
    const rows = buildLastMedicationSettingsRows(
      [
        {
          name: 'Acne Control Face wash',
          dosage: '2 drops',
          frequency: '1-0-1',
          timing: 'Before bath',
          duration: '1 month',
          application_method: '',
          instructions: 'Rinse gently',
        },
      ],
      'clinic-1',
    );

    const existing = new Map<string, any>([
      [
        'acne control face wash',
        {
          medicine_name: 'Acne Control Face wash',
          default_dosage: '1 drop',
          default_frequency: '0-0-1',
          default_timing: 'At night',
          default_duration: '7 days',
          default_application_method: 'Affected area',
          default_instructions: 'Old instruction',
          default_precautions: 'Avoid eyes',
        },
      ],
    ]);

    const merged = mergeWithExistingClinicDefaults(rows, existing);
    expect(merged[0]).toEqual({
      clinic_id: 'clinic-1',
      medicine_key: 'acne control face wash',
      medicine_name: 'Acne Control Face wash',
      default_dosage: '2 drops',
      default_frequency: '1-0-1',
      default_timing: 'Before bath',
      default_duration: '1 month',
      default_application_method: null,
      default_instructions: 'Rinse gently',
      default_precautions: 'Avoid eyes',
    });
  });

  it('overlays saved last-prescribed settings onto favourite/catalogue suggestions', () => {
    const clinicDefaults = new Map<string, any>([
      [
        'allegra 180',
        {
          default_dosage: '2 tablets',
          default_frequency: '0-0-1',
          default_timing: 'Before food',
          default_duration: '14 days',
          default_application_method: 'Face',
          default_instructions: 'Take at bedtime',
        },
      ],
    ]);

    const suggestion = applyClinicDefaultsToSuggestion(
      {
        source: 'favorite',
        brand_name: 'ALLEGRA 180',
        default_dosage: '1 tablet',
        default_frequency: '1-0-1',
        default_timing: 'After food',
        default_duration: '7 days',
        default_instructions: 'Old instruction',
      },
      clinicDefaults,
    );

    expect(suggestion).toMatchObject({
      default_dosage: '2 tablets',
      default_frequency: '0-0-1',
      default_timing: 'Before food',
      default_duration: '14 days',
      default_application_method: 'Face',
      default_instructions: 'Take at bedtime',
    });
  });
});
