export function extractionAllowed(batchOrRequest: any): boolean {
  if (!batchOrRequest || typeof batchOrRequest !== 'object') return false;
  return batchOrRequest.status === 'approved' || batchOrRequest.approved === true;
}
