import { describe, expect, it } from 'vitest';
import {
  applyMedicationDuration,
  getNewMedicationDuration,
} from '@/lib/prescriptions/medicationDuration';

describe('medicationDuration', () => {
  it('propagates first medicine duration to all other medicines', () => {
    const meds = [
      { name: 'B PROTIEN VANILLA', duration: '7 days' },
      { name: 'Acne Control Face wash', duration: '7 days' },
      { name: 'ALLEGRA 180', duration: '7 days' },
    ];

    const updated = applyMedicationDuration(meds, 0, '1 month');

    expect(updated.map((m) => m.duration)).toEqual([
      '1 month',
      '1 month',
      '1 month',
    ]);
  });

  it('allows changing a specific subsequent medicine individually without affecting others', () => {
    const meds = [
      { name: 'Med 1', duration: '1 month' },
      { name: 'Med 2', duration: '1 month' },
      { name: 'Med 3', duration: '1 month' },
    ];

    const updated = applyMedicationDuration(meds, 1, '5 days');

    expect(updated.map((m) => m.duration)).toEqual([
      '1 month',
      '5 days',
      '1 month',
    ]);
  });

  it('preserves manually customized durations when the first medicine duration changes again', () => {
    let meds = [
      { name: 'Med 1', duration: '7 days' },
      { name: 'Med 2', duration: '7 days' },
      { name: 'Med 3', duration: '7 days' },
    ];

    meds = applyMedicationDuration(meds, 0, '1 month');
    meds = applyMedicationDuration(meds, 1, '5 days');
    meds = applyMedicationDuration(meds, 0, '2 months');

    expect(meds.map((m) => m.duration)).toEqual([
      '2 months',
      '5 days',
      '2 months',
    ]);
  });

  it('keeps non-overridden rows synced across clearing and typing in the first row', () => {
    let meds = [
      { name: 'Med 1', duration: '7 days' },
      { name: 'Med 2', duration: '5 days' },
      { name: 'Med 3', duration: '7 days' },
    ];

    for (const val of ['', '1', '1 ', '14 days']) {
      meds = applyMedicationDuration(meds, 0, val);
    }

    expect(meds.map((m) => m.duration)).toEqual([
      '14 days',
      '5 days',
      '14 days',
    ]);
  });

  it('fills empty durations on subsequent rows when the first medicine duration is set', () => {
    const meds = [
      { name: 'Med 1', duration: '' },
      { name: 'Med 2', duration: '' },
    ];

    const updated = applyMedicationDuration(meds, 0, '10 days');
    expect(updated.map((m) => m.duration)).toEqual(['10 days', '10 days']);
  });

  it('inherits the first medicine duration for newly added rows', () => {
    expect(getNewMedicationDuration([{ duration: '1 month' }])).toBe('1 month');
    expect(getNewMedicationDuration([{ duration: '' }])).toBe('7 days');
    expect(getNewMedicationDuration([])).toBe('7 days');
    expect(getNewMedicationDuration([], '5 days')).toBe('5 days');
  });
});
