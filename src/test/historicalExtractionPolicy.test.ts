import { describe, expect, it } from 'vitest';
import { extractionAllowed } from '@/lib/patients/extractionPolicy';
describe('Paid historical extraction', () => {
  it('never extracts by default or upon upload/request/quotation alone', () => {
    for (const status of [undefined, null, '', 'uploading', 'uploaded', 'requested', 'quoted']) {
      expect(extractionAllowed(status)).toBe(false);
    }
  });
  it('permits extraction only after approval', () => {
    expect(extractionAllowed('approved')).toBe(true);
    expect(extractionAllowed('rejected')).toBe(false);
  });
});
