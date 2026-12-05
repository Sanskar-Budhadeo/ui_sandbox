export const PDF_UPLOAD_CONCURRENCY = 4;
export type UploadOutcome = { id: string; uploaded: boolean; error?: string };
/** Coalesce upload outcomes so a large queue never scans all files per completion. */
export function applyUploadOutcomes<T extends UploadOutcome>(files: T[], outcomes: Map<string, UploadOutcome>): T[] {
  return files.map(file => {
    const outcome = outcomes.get(file.id);
    return outcome ? { ...file, ...outcome } : file;
  });
}
export function historicalPdfPath(clinicId: string, batchId: string, fileId: string) {
  return `${clinicId}/bulk-history/${batchId}/${fileId}.pdf`;
}
export async function runUploadPool<T>(items: T[], upload: (item: T) => Promise<void>) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(PDF_UPLOAD_CONCURRENCY, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      if (item !== undefined) await upload(item);
    }
  }));
}