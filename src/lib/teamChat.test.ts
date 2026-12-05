import { describe, it, expect } from 'vitest';
import { getInitials, normalizeRole, CHAT_CHANNELS } from './teamChat';

describe('teamChat helper utilities', () => {
  it('correctly generates initials for single and multi-word names', () => {
    expect(getInitials('Anita Sharma')).toBe('AS');
    expect(getInitials('Dr. Rajesh Kumar Gupta')).toBe('DG');
    expect(getInitials('Receptionist')).toBe('RE');
    expect(getInitials('')).toBe('TM');
  });

  it('normalizes various raw role strings into clean UI badge titles', () => {
    expect(normalizeRole('doctor')).toBe('Doctor');
    expect(normalizeRole('consultant_dermatologist')).toBe('Doctor');
    expect(normalizeRole('clinic_admin')).toBe('Clinic Admin');
    expect(normalizeRole('owner')).toBe('Clinic Admin');
    expect(normalizeRole('receptionist')).toBe('Front Desk');
    expect(normalizeRole('front_desk')).toBe('Front Desk');
    expect(normalizeRole('nurse')).toBe('Nurse');
    expect(normalizeRole('therapist')).toBe('Therapist');
    expect(normalizeRole('cashier')).toBe('Billing / Accounts');
    expect(normalizeRole('manager')).toBe('Manager');
    expect(normalizeRole(undefined)).toBe('Staff');
  });

  it('provides predefined channels including general and emergency_alerts', () => {
    const ids = CHAT_CHANNELS.map((c) => c.id);
    expect(ids).toContain('general');
    expect(ids).toContain('front_desk');
    expect(ids).toContain('clinical_ot');
    expect(ids).toContain('emergency_alerts');
  });
});
