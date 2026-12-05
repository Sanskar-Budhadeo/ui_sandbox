/**
 * Upload one master's sheet, review it as a table, optionally enrich it with AI
 * and then import either the original or the enriched rows.
 */
import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loader2, Sparkles } from 'lucide-react';
import { MASTER_IMPORTERS, type MasterImportKey } from '@/components/bulk-upload';
import { isTemplateExampleRow, normalizeSheetRow } from '../../lib/workbookSheetMatcher';
import { WorkbookReviewDialog, type ReviewSheet } from './WorkbookReviewDialog';

interface MasterAiImportButtonProps {
  importKey: MasterImportKey;
  label: string;
  clinicId: string | null;
  clinicName?: string | null;
  onComplete: () => void;
}

export function MasterAiImportButton({
  importKey,
  label,
  clinicId,
  clinicName,
  onComplete,
}: MasterAiImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [sheets, setSheets] = useState<ReviewSheet[]>([]);
  const [open, setOpen] = useState(false);

  if (!MASTER_IMPORTERS[importKey]) return null;

  const handleFile = async (file: File) => {
    if (!clinicId) {
      toast.error('Select a clinic first.');
      return;
    }
    setBusy(true);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      /** Prefer a sheet whose name matches this master, else the first tab. */
      const canon = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      const wanted = canon(label);
      const sheetName =
        wb.SheetNames.find((n) => canon(n) === wanted) ||
        wb.SheetNames.find((n) => canon(n).includes(wanted) || wanted.includes(canon(n))) ||
        wb.SheetNames[0];

      const rows = XLSX.utils
        .sheet_to_json<Record<string, any>>(wb.Sheets[sheetName], { defval: '' })
        .map(normalizeSheetRow)
        .filter((row) => !isTemplateExampleRow(row))
        .filter((row) => Object.values(row).some((v) => String(v ?? '').trim() !== ''));

      if (!rows.length) {
        toast.error('That sheet has no data rows.');
        return;
      }
      setSheets([{ sheetName, label, importKey, rows }]);
      setOpen(true);
    } catch (e: any) {
      toast.error(e?.message || 'Could not read this file.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={busy || !clinicId}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="mr-1.5 h-4 w-4" />
        )}
        Upload & review with AI
      </Button>

      {open && (
        <WorkbookReviewDialog
          open={open}
          onOpenChange={setOpen}
          sheets={sheets}
          clinicId={clinicId}
          clinicName={clinicName}
          title={`Review ${label} upload`}
          onImported={onComplete}
        />
      )}
    </>
  );
}
