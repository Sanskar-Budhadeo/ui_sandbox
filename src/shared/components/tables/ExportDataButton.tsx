import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

export interface ExportDataButtonProps<T> {
  data: T[];
  filename: string;
  columns: { key: keyof T; label: string }[];
  disabled?: boolean;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function ExportDataButton<T extends Record<string, any>>({
  data,
  filename,
  columns,
  disabled = false,
  variant = 'outline',
  size = 'default',
}: ExportDataButtonProps<T>) {
  const [isExporting, setIsExporting] = useState(false);

  const prepareData = () => {
    return data.map((row) => {
      const exportRow: Record<string, string | number> = {};
      columns.forEach((col) => {
        const rawValue = row[col.key];
        let value: string | number;
        if (rawValue === null || rawValue === undefined) {
          value = '';
        } else if (typeof rawValue === 'object') {
          value = JSON.stringify(rawValue);
        } else if (typeof rawValue === 'boolean') {
          value = rawValue ? 'Yes' : 'No';
        } else {
          value = rawValue as string | number;
        }
        exportRow[col.label] = value;
      });
      return exportRow;
    });
  };

  const exportToExcel = () => {
    setIsExporting(true);
    try {
      const exportData = prepareData();
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      XLSX.writeFile(wb, `${filename}.xlsx`);
      toast.success('Exported to Excel');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export to Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const exportToCSV = () => {
    setIsExporting(true);
    try {
      const exportData = prepareData();
      const ws = XLSX.utils.json_to_sheet(exportData);
      const csv = XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${filename}.csv`;
      link.click();
      toast.success('Exported to CSV');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export to CSV');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size={size} disabled={disabled || isExporting}>
          {isExporting ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={exportToExcel} className="cursor-pointer">
          <FileSpreadsheet className="h-4 w-4 mr-2 text-emerald-600" />
          Export to Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToCSV} className="cursor-pointer">
          <FileText className="h-4 w-4 mr-2 text-sky-600" />
          Export to CSV (.csv)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default ExportDataButton;
