import { describe, it, expect } from 'vitest';
import { compilePattern, classifyId } from './patientIdValidator';

describe('patient ID format check', () => {
  const re = compilePattern('{YY}{MM}{SEQ:4}');
  it('accepts an ID that follows the clinic format', () => expect(classifyId('26040138', re)).toBe('valid'));
  it('flags a legacy ID as a mismatch', () => expect(classifyId('OLD-492', re)).toBe('mismatch'));
  it('flags a blank ID as missing', () => expect(classifyId('  ', re)).toBe('missing'));
  it('checks branch-prefixed formats', () => {
    const r = compilePattern('{BRANCH_CODE}-{YY}{MM}{SEQ:4}', { branchCodes: ['AJM'] });
    expect(classifyId('AJM-26040138', r)).toBe('valid');
    expect(classifyId('XYZ-26040138', r)).toBe('mismatch');
  });
});
