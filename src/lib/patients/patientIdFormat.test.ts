import { describe, expect, it } from 'vitest';
import { matchesPatientIdFormat } from './patientIdFormat';

describe('clinic patient ID format check', () => {
  it('accepts an ID that follows the clinic format', () => {
    expect(matchesPatientIdFormat('26100042', '{YY}{MM}{SEQ:4}')).toBe(true);
  });
  it('flags an Excel ID that does not follow the clinic format', () => {
    expect(matchesPatientIdFormat('PC-77', '{YY}{MM}{SEQ:4}')).toBe(false);
  });
  it('supports clinic code prefixes', () => {
    expect(matchesPatientIdFormat('PAN-0012', '{CLINIC_CODE}-{SEQ:4}')).toBe(true);
  });
  it('treats a blank ID as fine (one will be generated)', () => {
    expect(matchesPatientIdFormat('', '{YY}{MM}{SEQ:4}')).toBe(true);
  });
});
