import { describe, expect, it } from 'vitest';
import { formatClinicalSoap, parseClinicalSoap } from '@/lib/clinicalSoapSummary';

describe('clinical SOAP responses', () => {
  it('formats fenced JSON while retaining clinical values', () => {
    const output = formatClinicalSoap('```json\n{"subjective":{"chief_complaint":"Itchy rash"},"assessment":{"primary_diagnosis":"Eczema"},"plan":{"follow_up":"Two weeks"}}\n```');
    expect(output).toContain('chief complaint: Itchy rash');
    expect(output).toContain('primary diagnosis: Eczema');
    expect(output).toContain('follow up: Two weeks');
    expect(output).not.toContain('"subjective":');
  });
  it('accepts structured objects and preserves arrays', () => {
    const content = { assessment: { differential_diagnoses: ['Eczema', 'Psoriasis'] } };
    expect(parseClinicalSoap(content)).toEqual(content);
    expect(formatClinicalSoap(content)).toContain('Eczema\nPsoriasis');
  });
  it('preserves prose and rejects unrelated or malformed JSON', () => {
    expect(formatClinicalSoap('Clinical prose')).toBe('Clinical prose');
    expect(parseClinicalSoap('{bad json}')).toBeNull();
    expect(parseClinicalSoap('{"other":1}')).toBeNull();
  });
});