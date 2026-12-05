import { describe, expect, it } from 'vitest';
import { deriveReportList, filterArchivedPatients } from '@/lib/reportListFilters';
import { averageReportScore } from '@/lib/reportScores';
const reports = ['facial', 'hair', 'skin'].map((report_type, i) => ({ report_type: report_type as 'facial' | 'hair' | 'skin', patient_name: i === 0 ? 'Alice' : 'Bob', patient_email: '', analysis_summary: '', created_at: '2026-11-03T12:00:00' }));
describe('Jira report regressions', () => {
  it('AT-15 preserves all category counts when choosing a tab', () => {
    const all = deriveReportList(reports, '', 'all');
    const hair = deriveReportList(reports, '', 'hair');
    expect(hair.visible.map(r => r.report_type)).toEqual(['hair']);
    expect(hair.counts).toEqual({ all: 3, facial: 1, hair: 1, skin: 1 });
    expect(hair.counts).toEqual(all.counts);
  });
  it('AT-15 counts obey search and inclusive local date range', () => {
    expect(deriveReportList(reports, ' Alice ', 'hair').counts).toEqual({ all: 1, facial: 1, hair: 0, skin: 0 });
    expect(deriveReportList(reports, '', 'all', { from: new Date(2026, 10, 3) }).counts.all).toBe(3);
    expect(deriveReportList(reports, '', 'all', { from: new Date(2026, 10, 4) }).counts.all).toBe(0);
  });
  it('AT-16 filters archived name and formatted phone without matching all names to empty digits', () => {
    const patients = [{ full_name: 'Alice', phone: '+91 12345 67890' }, { full_name: 'Bob', phone: '98765' }];
    expect(filterArchivedPatients(patients, ' alice ')).toEqual([patients[0]]);
    expect(filterArchivedPatients(patients, '12345-67890')).toEqual([patients[0]]);
    expect(filterArchivedPatients(patients, 'nobody')).toEqual([]);
  });
  it('AT-18 rejects non-finite scores and averages numeric strings correctly', () => {
    expect(averageReportScore([undefined, null, NaN, Infinity, 'invalid'])).toBe(0);
    expect(averageReportScore(['60', 80, undefined])).toBe(70);
    expect(averageReportScore([0])).toBe(0);
  });
});