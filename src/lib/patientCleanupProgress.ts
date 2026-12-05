export interface CleanupItem { subject_id: string; freed_id: string | null; status: string; error: string | null }
export interface CleanupSnapshot {
  job: { id: string; status: string; total: number };
  items: CleanupItem[];
}
/** Only resume unfinished work; an explicit job ID may show its own completion. */
export function visibleCleanupSnapshot(snapshot: CleanupSnapshot | null, jobId: string | null) {
  if (!snapshot) return null;
  if (jobId) return snapshot.job.id === jobId ? snapshot : null;
  return ['queued', 'running'].includes(snapshot.job.status) ? snapshot : null;
}
export function cleanupProgress(snapshot: CleanupSnapshot) {
  const archived = snapshot.items.filter((i) => i.status === 'archived').length;
  const failed = snapshot.items.filter((i) => i.status === 'failed').length;
  const done = archived + failed;
  return { archived, failed, done, total: snapshot.job.total,
    percent: snapshot.job.total ? Math.min(100, done / snapshot.job.total * 100) : 0,
    active: snapshot.job.status === 'queued' || snapshot.job.status === 'running' };
}
// A reused ID alone never proves the current conflict was cleaned up.
export function freedCleanupRows(snapshot: CleanupSnapshot, conflicts: { rowIndex: number; existingPatientId: string; id: string }[]) {
  return conflicts.filter((c) => snapshot.items.some((i) => i.status === 'archived' &&
    i.subject_id === c.existingPatientId && i.freed_id === c.id)).map((c) => c.rowIndex);
}