import { describe, it, expect } from 'vitest';
import { validateClinicProfile } from '@/clinic-admin/lib/clinicProfileValidation';

describe('validateClinicProfile', () => {
  it('rejects whitespace-only clinic name', () => {
    const res = validateClinicProfile({
      clinicName: '   ',
      phone: '+9108041234567',
      email: 'info@apexaesthetics.in',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.clinicName).toBe('Clinic name cannot be blank');
  });

  it('rejects malformed email address', () => {
    const res = validateClinicProfile({
      clinicName: 'Apex Aesthetics',
      phone: '+9108041234567',
      email: 'invalid-email',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.email).toBe('Enter a valid email address');
  });

  it('rejects incomplete phone number like +91 1', () => {
    const res = validateClinicProfile({
      clinicName: 'Apex Aesthetics',
      phone: '+911',
      email: 'info@apexaesthetics.in',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.phone).toBe('Enter a valid phone number');
  });

  it('accepts valid clinic name, Indian landline/mobile, international phone, and email', () => {
    const landline = validateClinicProfile({
      clinicName: '  Apex Aesthetics & Dermatology Pvt Ltd  ',
      phone: '+9108041234567',
      email: 'info@apexaesthetics.in',
    });
    expect(landline.valid).toBe(true);
    expect(landline.normalized).toEqual({
      clinicName: 'Apex Aesthetics & Dermatology Pvt Ltd',
      phone: '+9108041234567',
      email: 'info@apexaesthetics.in',
    });

    const mobile = validateClinicProfile({
      clinicName: 'Apex Aesthetics',
      phone: '+919876543210',
      email: '',
    });
    expect(mobile.valid).toBe(true);
    expect(mobile.normalized.email).toBeNull();

    const intl = validateClinicProfile({
      clinicName: 'Apex Aesthetics',
      phone: '+12025550123',
      email: 'team@apex.com',
    });
    expect(intl.valid).toBe(true);
  });
});
