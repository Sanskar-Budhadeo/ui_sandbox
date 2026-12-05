import type { ClassifiedPatientRow, RowReviewResolution } from './patientImportDeduplicator';

export function familyResolutionComplete(row: ClassifiedPatientRow, resolutions: Map<number, RowReviewResolution>): boolean {
  const res = resolutions.get(row.index);
  if (!res) return false;
  if (res.resolution !== 'new_family_member') return true;
  if (!res.relationType) return false;
  if (res.relatedPatientId) return !!row.matchedCandidates?.some(c => c.profileId === res.relatedPatientId);
  if (res.relatedRowIndex === undefined || !row.sheetMatches?.some(s => s.index === res.relatedRowIndex)) return false;
  const seen = new Set([row.index]);
  let target = res.relatedRowIndex;
  while (true) {
    if (seen.has(target)) return false;
    seen.add(target);
    const next = resolutions.get(target);
    if (!next || next.resolution === 'skip_row' || next.resolution === 'same_person_skip') return false;
    if (next.resolution === 'unrelated_new_profile') return true;
    if (!next.relationType) return false;
    if (next.relatedPatientId) return true;
    if (next.relatedRowIndex === undefined) return false;
    target = next.relatedRowIndex;
  }
}

export function familyImportBatch(rows: ClassifiedPatientRow[], completed: Map<number, string>, size: number): ClassifiedPatientRow[] {
  return rows.filter(row => row.familyRelation?.relatedRowIndex === undefined || completed.has(row.familyRelation.relatedRowIndex)).slice(0, size);
}