import { describe, expect, it } from 'vitest';
import { importOutcome, importRowsIndividually } from '@/lib/bulkImportResult';

describe('KAN-205 medicine import outcomes', () => {
  it('zero saved and ten failed is failure, not success', () => {
    expect(importOutcome({ success: 0, failed: 10 })).toBe('failed');
  });
  it('isolates invalid medicines and reports their original sheet row', async () => {
    const result = await importRowsIndividually([2, 4, 9], async row => ({ error: row === 4 ? { message: 'Invalid HSN code' } : null }), row => row);
    expect(result).toEqual({ success: 2, failed: 1, errors: [{ row: 4, message: 'Invalid HSN code' }] });
    expect(importOutcome(result)).toBe('partial');
  });
  it('never retries an uncertain write or continues after it', async () => {
    const calls: number[] = [];
    await expect(importRowsIndividually([2, 3], async row => { calls.push(row); throw new Error('network'); }, row => row)).rejects.toThrow('network');
    expect(calls).toEqual([2]);
  });
});