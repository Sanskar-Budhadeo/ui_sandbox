import * as XLSX from 'xlsx';

/**
 * Genuine OpenXML Excel workbook generator using SheetJS.
 * KAN-86: Generates valid .xlsx files instead of plain CSV text renamed to .xlsx.
 */
export function exportToExcel<T extends Record<string, any>>(
  rows: T[],
  filename: string,
  sheetName = 'Sheet1'
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const cleanName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, cleanName);
}

export function exportToCsv<T extends Record<string, any>>(
  rows: T[],
  filename: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
