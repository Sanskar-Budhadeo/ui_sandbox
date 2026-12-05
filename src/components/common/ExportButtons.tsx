import * as XLSX from 'xlsx';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Row = Record<string, unknown>;

const fileBase = (name: string) =>
  `Medikno_${name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`;

export function exportRows(rows: Row[], name: string, type: 'csv' | 'xlsx') {
  const ws = XLSX.utils.json_to_sheet(rows);
  if (type === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${fileBase(name)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    return;
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  XLSX.writeFile(wb, `${fileBase(name)}.xlsx`);
}

export function ExportButtons({ rows, name }: { rows: () => Row[] | Promise<Row[]>; name: string }) {
  const run = async (type: 'csv' | 'xlsx') => exportRows(await rows(), name, type);
  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="outline" onClick={() => void run('csv')}>
        <Download className="h-4 w-4 mr-1" /> CSV
      </Button>
      <Button size="sm" variant="outline" onClick={() => void run('xlsx')}>
        <Download className="h-4 w-4 mr-1" /> Excel
      </Button>
    </div>
  );
}
