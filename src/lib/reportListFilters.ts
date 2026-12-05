interface FilterableReport { report_type: 'facial' | 'hair' | 'skin'; created_at: string; patient_name: string; patient_email: string; analysis_summary: string }
/** Counts obey date/search filters independently of the category tab. */
export function deriveReportList<T extends FilterableReport>(reports: T[], search: string, category: string, range?: { from?: Date; to?: Date }) {
  const query = search.trim().toLowerCase();
  const from = range?.from ? new Date(range.from) : undefined;
  from?.setHours(0, 0, 0, 0);
  const to = range?.from ? new Date(range.to || range.from) : undefined;
  to?.setHours(23, 59, 59, 999);
  const base = reports.filter(report => {
    const date = new Date(report.created_at);
    return (!from || !to || (date >= from && date <= to)) && (!query || [report.patient_name, report.patient_email, report.analysis_summary].some(value => value.toLowerCase().includes(query)));
  });
  return { visible: category === 'all' ? base : base.filter(r => r.report_type === category), counts: { all: base.length, facial: base.filter(r => r.report_type === 'facial').length, hair: base.filter(r => r.report_type === 'hair').length, skin: base.filter(r => r.report_type === 'skin').length } };
}
export function filterArchivedPatients<T extends { full_name: string; phone?: string | null }>(patients: T[], search: string): T[] {
  const query = search.trim().toLowerCase();
  const digits = query.replace(/\D/g, '');
  return !query ? patients : patients.filter(p => p.full_name.toLowerCase().includes(query) || (digits.length > 0 && (p.phone || '').replace(/\D/g, '').includes(digits)));
}