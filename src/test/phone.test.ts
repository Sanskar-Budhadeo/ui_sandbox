import { describe, it, expect } from 'vitest';
import { formatPhoneDisplay, normalizePhone, validatePhone, sanitizePhoneInput } from '@/lib/phone';
import { newPatientSchema, patientPhoneSchema } from '@/components/appointments/appointmentSchema';

describe('Phone utility - formatPhoneDisplay, normalizePhone, validatePhone', () => {
  it('formats clean 10 digit number', () => {
    expect(formatPhoneDisplay('9876543210')).toBe('+91 98765 43210');
  });

  it('formats number with existing +91 prefix', () => {
    expect(formatPhoneDisplay('+91 98765 43210')).toBe('+91 98765 43210');
    expect(formatPhoneDisplay('+919876543210')).toBe('+91 98765 43210');
  });

  it('formats number with 91 prefix without plus', () => {
    expect(formatPhoneDisplay('919876543210')).toBe('+91 98765 43210');
  });

  it('clears to empty string when cleared or prefix left', () => {
    expect(formatPhoneDisplay('')).toBe('');
    expect(formatPhoneDisplay('   ')).toBe('');
    expect(formatPhoneDisplay('+')).toBe('');
    expect(formatPhoneDisplay('+9')).toBe('');
    expect(formatPhoneDisplay('+91')).toBe('');
    expect(formatPhoneDisplay('+91 ')).toBe('');
  });

  it('simulates progressive user typing without duplicating prefix digits', () => {
    let current = '';
    const digits = '9876543210';
    const outputs: string[] = [];

    for (const d of digits) {
      current = formatPhoneDisplay(current + d);
      outputs.push(current);
    }

    expect(outputs).toEqual([
      '+91 9',
      '+91 98',
      '+91 987',
      '+91 9876',
      '+91 98765',
      '+91 98765 4',
      '+91 98765 43',
      '+91 98765 432',
      '+91 98765 4321',
      '+91 98765 43210',
    ]);
  });

  it('simulates progressive backspacing and clears to empty string without 111111111 bug', () => {
    let current = '+91 98765 43210';
    const backspaced: string[] = [];

    while (current.length > 0) {
      current = formatPhoneDisplay(current.slice(0, -1));
      backspaced.push(current);
    }

    expect(backspaced).toEqual([
      '+91 98765 4321',
      '+91 98765 432',
      '+91 98765 43',
      '+91 98765 4',
      '+91 98765',
      '+91 9876',
      '+91 987',
      '+91 98',
      '+91 9',
      '',
    ]);
  });

  it('normalizes numbers consistently', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('9876543210');
    expect(normalizePhone('+919876543210')).toBe('9876543210');
    expect(normalizePhone('919876543210')).toBe('9876543210');
    expect(normalizePhone('98765-43210')).toBe('9876543210');
    expect(normalizePhone('')).toBe('');
  });

  it('validates 10-digit phone numbers correctly', () => {
    expect(validatePhone('+91 98765 43210')).toEqual({ valid: true, normalized: '9876543210' });
    expect(validatePhone('9876543210')).toEqual({ valid: true, normalized: '9876543210' });
    expect(validatePhone('')).toEqual({ valid: false, error: 'Phone number is required', normalized: '' });
    expect(validatePhone('12345').valid).toBe(false);
    expect(validatePhone('12345').normalized).toBe('12345');
  });
});

import { isInternationalPhone } from '@/lib/phone';
describe('International phone numbers (KAN-179)', () => {
  it('accepts Singapore eight-digit numbers with their country prefix in booking registration', () => {
    expect(patientPhoneSchema.parse('+65 8123 4567')).toBe('+6581234567');
    expect(newPatientSchema.parse({ full_name: 'QA Patient', phone: '+65 8123 4567', birth_date: '1990-01-01', gender: 'female' }).phone).toBe('+6581234567');
  });
  it('preserves international prefixes while typing and accepts 00 prefixes', () => {
    expect(sanitizePhoneInput('+')).toBe('+');
    expect(sanitizePhoneInput('+44 7911-123456')).toBe('+447911123456');
    expect(sanitizePhoneInput('0044 7911 123456')).toBe('+447911123456');
    expect(validatePhone('0044 7911 123456').normalized).toBe('+447911123456');
  });
  it('rejects extra digits instead of converting them to another patient phone', () => {
    expect(validatePhone('1239876543210').valid).toBe(false);
    expect(normalizePhone('1239876543210')).toBe('1239876543210');
    expect(validatePhone('+9999876543210').valid).toBe(false);
    expect(validatePhone('+91987654321099').valid).toBe(false);
    expect(sanitizePhoneInput('987654321099')).toBe('987654321099');
  });
  it('accepts overseas numbers with country code', () => {
    expect(validatePhone('+44 7911 123456')).toEqual({ valid: true, normalized: '+447911123456' });
    expect(validatePhone('+1 415-555-2671').normalized).toBe('+14155552671');
    expect(normalizePhone('+971 50 123 4567')).toBe('+971501234567');
    expect(isInternationalPhone('+91 98765 43210')).toBe(false);
  });
  it('keeps Indian numbers as 10 digits', () => {
    expect(validatePhone('+91 98765 43210')).toEqual({ valid: true, normalized: '9876543210' });
  });
});
