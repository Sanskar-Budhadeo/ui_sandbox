import { describe, expect, it } from 'vitest';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';
import { clinicConsultationPrice } from '@/lib/consultationPricing';
import { therapistOptions, isTherapistRole } from '@/lib/booking/therapistOptions';
import { toggleBodyMark } from '@/lib/bodyMapSelection';

describe('clinic booking corrections', () => {
  it('KAN-156 excludes technicians, pharmacists and branch admins from therapist-only lists', () => {
    const rows = ['therapist', 'technician', 'pharmacist', 'branch_admin', 'nurse', 'paramedic'].map(role => ({ user_id: role, role }));
    expect(therapistOptions(rows, undefined, true).map(p => p.id)).toEqual(['therapist']);
    expect(rows.filter(r => isTherapistRole(r.role)).map(r => r.user_id)).toEqual(['therapist']);
  });
  it('prefers the canonical clinic ID over compatibility and global labels', () => {
    expect(clinicPatientDisplayId({ patient_code: 'legacy', clinic_patient_id: '2610501', profile_clinic_patient_id: 'global' })).toBe('2610501');
  });
  it('keeps labels independent for the same patient across clinics', () => {
    expect(clinicPatientDisplayId({ patient_code: 'A501' })).toBe('A501');
    expect(clinicPatientDisplayId({ patient_code: 'B700' })).toBe('B700');
  });
  it('uses the separate follow-up price rather than the consultation price', () => {
    expect(clinicConsultationPrice('Follow-up Consultation', { default_consultation_price: 500, default_follow_up_price: 200 })).toBe(200);
  });
  it('preserves free follow-ups', () => {
    expect(clinicConsultationPrice('follow_up', { default_consultation_price: 500, default_follow_up_price: 0 })).toBe(0);
  });
  it('does not substitute a regular consultation fee for an unconfigured follow-up', () => {
    expect(clinicConsultationPrice('follow_up', { default_consultation_price: 500 })).toBeNull();
  });
  it('keeps the consultation price independent', () => {
    expect(clinicConsultationPrice('Consultation', { default_consultation_price: 500, default_follow_up_price: 200 })).toBe(500);
  });
  it('shows eligible clinic-wide therapists without requiring a branch', () => {
    expect(therapistOptions([{ user_id: 'profile1', staff_role: 'therapist', branch_id: null }, { user_id: 'profile2', role: 'nurse' }]).map(p => p.id)).toEqual(['profile1', 'profile2']);
  });
  it('deduplicates valid profile IDs and excludes unlinked staff', () => {
    expect(therapistOptions([{ user_id: 'profile1', role: 'therapist' }, { user_id: 'profile1', staff_role: 'therapist' }, { user_id: null, role: 'therapist' }]).map(p => p.id)).toEqual(['profile1']);
  });
  it('excludes therapists assigned only to another branch', () => {
    expect(therapistOptions([{ user_id: 'p1', role: 'therapist', branch_id: 'B' }], 'A')).toEqual([]);
  });
  it('includes clinical operator roles (technician, laser_technician, cosmetologist)', () => {
    expect(therapistOptions([
      { user_id: 'p1', role: 'technician' },
      { user_id: 'p2', staff_role: 'laser_technician' },
      { user_id: 'p3', role: 'cosmetologist' },
      { user_id: 'p4', role: 'receptionist' },
    ]).map(p => p.id)).toEqual(['p1', 'p2', 'p3']);
  });
  it('retains multiple areas and coordinates across diagram views', () => {
    const first = { body_region: 'front:chest', x_coordinate: 40, y_coordinate: 30 };
    const second = { body_region: 'back:back', x_coordinate: 60, y_coordinate: 50 };
    expect(toggleBodyMark(toggleBodyMark([], first), second)).toEqual([first, second]);
  });
  it('deselects one area without losing the others', () => {
    const first = { body_region: 'front:chest', x_coordinate: 40, y_coordinate: 30 };
    const second = { body_region: 'back:back', x_coordinate: 60, y_coordinate: 50 };
    expect(toggleBodyMark([first, second], first)).toEqual([second]);
  });
});