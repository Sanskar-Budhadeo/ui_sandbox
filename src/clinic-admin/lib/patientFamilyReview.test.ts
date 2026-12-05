import { describe, expect, it } from 'vitest';
import { familyImportBatch, familyResolutionComplete } from './patientFamilyReview';
import type { ClassifiedPatientRow, RowReviewResolution } from './patientImportDeduplicator';

const row: ClassifiedPatientRow = { index: 1495, name: 'Reem', phone: '9000000001', status: 'needs_review', statusReason: '', action: 'review', sheetMatches: [{ index: 1496, name: 'Dhai' }] };

describe('spreadsheet family review', () => {
  it('allows a family link to a new spreadsheet member without a clinic candidate', () => {
    const choices = new Map<number, RowReviewResolution>([[1495, { resolution: 'new_family_member', relatedRowIndex: 1496, relationType: 'parent' }], [1496, { resolution: 'unrelated_new_profile' }]]);
    expect(familyResolutionComplete(row, choices)).toBe(true);
  });
  it('rejects skipped family anchors', () => {
    expect(familyResolutionComplete(row, new Map([[1495, { resolution: 'new_family_member', relatedRowIndex: 1496, relationType: 'parent' }], [1496, { resolution: 'skip_row' }]]))).toBe(false);
  });
  it('rejects circular family links', () => {
    expect(familyResolutionComplete(row, new Map([[1495, { resolution: 'new_family_member', relatedRowIndex: 1496, relationType: 'parent' }], [1496, { resolution: 'new_family_member', relatedRowIndex: 1495, relationType: 'child' }]]))).toBe(false);
  });
  it('requires an explicit relationship', () => {
    expect(familyResolutionComplete(row, new Map([[1495, { resolution: 'new_family_member', relatedRowIndex: 1496 }], [1496, { resolution: 'unrelated_new_profile' }]]))).toBe(false);
  });
  it('imports the anchor before its dependent regardless of spreadsheet order', () => {
    const dependent = { ...row, action: 'create_family' as const, familyRelation: { relatedRowIndex: 1496, relationType: 'parent' as const } };
    const anchor = { ...row, index: 1496, action: 'create' as const };
    expect(familyImportBatch([dependent, anchor], new Map(), 50).map(r => r.index)).toEqual([1496]);
    expect(familyImportBatch([dependent], new Map([[1496, 'saved-profile']]), 50).map(r => r.index)).toEqual([1495]);
  });
  it('never schedules a dependent after its anchor failed', () => {
    expect(familyImportBatch([{ ...row, familyRelation: { relatedRowIndex: 1496, relationType: 'parent' } }], new Map(), 50)).toEqual([]);
  });
});