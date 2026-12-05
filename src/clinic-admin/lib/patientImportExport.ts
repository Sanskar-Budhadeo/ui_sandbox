import * as XLSX from 'xlsx';
import type { ClassifiedPatientRow } from './patientImportDeduplicator';

/** Export every invalid row, not just the current search or page. */
export function invalidPatientWorkbook(rows: ClassifiedPatientRow[], sourceRows: Record<string, unknown>[]) {
  const data = rows.filter((row) => row.status === 'invalid').map((row) => ({
    ...sourceRows[row.index - 2],
    'Clinic Patient ID': row.clinicPatientId ?? '',
    'Full Name': row.name,
    Phone: row.phone ?? '',
    Email: row.email ?? '',
    'Date of Birth': row.rawBirthDate ?? row.birthDate ?? '',
    'Sheet Row': row.index,
    'Why invalid?': row.statusReason,
  }));
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(data);
  sheet['!cols'] = Object.keys(data[0] ?? {}).map((key) => ({ wch: key === 'Why invalid?' ? 80 : 24 }));
  XLSX.utils.book_append_sheet(workbook, sheet, 'Invalid Data');
  return workbook;
}

export function downloadInvalidPatients(rows: ClassifiedPatientRow[], sourceRows: Record<string, unknown>[]) {
  const bytes = XLSX.write(invalidPatientWorkbook(rows, sourceRows), { type: 'array', bookType: 'xlsx' });
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'invalid-patients.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}