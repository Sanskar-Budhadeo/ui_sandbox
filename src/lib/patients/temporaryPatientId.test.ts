import { describe, expect, it } from 'vitest';
import { canReviseTemporaryId } from './temporaryPatientId';

describe('temporary clinic ID correction', () => {
  it('allows a temporary ID to be corrected before appointments', () => {
    expect(canReviseTemporaryId(true, 0, false)).toBe(true);
  });
  it('allows only one correction', () => {
    expect(canReviseTemporaryId(true, 1, false)).toBe(false);
  });
  it('locks correction when an appointment exists', () => {
    expect(canReviseTemporaryId(true, 0, true)).toBe(false);
  });
  it('does not identify a permanent ID as temporary', () => {
    expect(canReviseTemporaryId(false, 0, false)).toBe(false);
  });
});