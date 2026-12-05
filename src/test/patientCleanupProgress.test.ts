import { describe, expect, it } from 'vitest';
import { cleanupProgress, freedCleanupRows, visibleCleanupSnapshot, type CleanupSnapshot } from '@/lib/patientCleanupProgress';
const snapshot: CleanupSnapshot = { job: { id: 'job', status: 'running', total: 338 }, items: [
  { subject_id: 'old', freed_id: '26100009', status: 'archived', error: null },
  { subject_id: 'blocked', freed_id: '2', status: 'failed', error: 'blocked' },
  { subject_id: 'waiting', freed_id: '3', status: 'pending', error: null },
] };
describe('background cleanup progress', () => {
  it('does not show an old completed job when beginning a new cleanup', () => {
    expect(visibleCleanupSnapshot({ ...snapshot, job: { ...snapshot.job, status: 'completed' } }, null)).toBeNull();
  });
  it('resumes active work and only accepts completion for the current job', () => {
    expect(visibleCleanupSnapshot(snapshot, null)).toBe(snapshot);
    const completed = { ...snapshot, job: { ...snapshot.job, status: 'completed' } };
    expect(visibleCleanupSnapshot(completed, 'job')).toBe(completed);
    expect(visibleCleanupSnapshot(completed, 'other-job')).toBeNull();
  });
  it('shows progress against all 338 selected patients including failures', () => {
    expect(cleanupProgress(snapshot)).toEqual({ archived: 1, failed: 1, done: 2, total: 338, percent: 2 / 338 * 100, active: true });
  });
  it('never frees a failed patient or a different holder of the same ID', () => {
    expect(freedCleanupRows(snapshot, [
      { rowIndex: 5256, existingPatientId: 'old', id: '26100009' },
      { rowIndex: 2, existingPatientId: 'blocked', id: '2' },
      { rowIndex: 3, existingPatientId: 'different', id: '26100009' },
    ])).toEqual([5256]);
  });
  it('completed jobs remain visible with no active worker indicator', () => {
    expect(cleanupProgress({ job: { id: 'job', status: 'completed', total: 1 }, items: [snapshot.items[0]] })).toEqual({ archived: 1, failed: 0, done: 1, total: 1, percent: 100, active: false });
  });
});