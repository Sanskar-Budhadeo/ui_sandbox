/**
 * Imports a whole checklist group from the multi-tab master onboarding workbook.
 * Each sheet is matched (case/space insensitive) against the group's item labels,
 * ids or importer keys and routed to that master's importer.
 *
 * The file is parsed but NOT written: the rows open in the review dialog first,
 * where they can be enriched with AI and imported as original or enriched.
 */
import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { MASTER_IMPORTERS } from '@/components/bulk-upload';
import type { ChecklistGroup } from '../lib/onboardingChecklist';
import {
  findItemForSheet,
  isTemplateExampleRow,
  normalizeSheetRow,
} from '../lib/workbookSheetMatcher';
import { WorkbookReviewDialog, type ReviewSheet } from './onboarding/WorkbookReviewDialog';

interface GroupWorkbookImportButtonProps {
  group: ChecklistGroup;
  clinicId: string | null;
  clinicName?: string | null;
  onComplete: () => void;
}

export function GroupWorkbookImportButton({
  group,
  clinicId,
  clinicName,
  onComplete,
}: GroupWorkbookImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [sheets, setSheets] = useState<ReviewSheet[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);

  const importable = group.items.filter((i) => i.importKey);
  if (!importable.length) return null;

  const handleFile = async (file: File) => {
    if (!clinicId) {
      toast.error('Select a clinic first.');
      return;
    }
    setBusy(true);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const parsed: ReviewSheet[] = [];

      for (const sheetName of wb.SheetNames) {
        const target = findItemForSheet(sheetName, importable);
        if (!target?.importKey) continue;
        if (!MASTER_IMPORTERS[target.importKey]) continue;

        const rows = XLSX.utils
          .sheet_to_json<Record<string, any>>(wb.Sheets[sheetName], { defval: '' })
          .map(normalizeSheetRow)
          .filter((row) => !isTemplateExampleRow(row))
          .filter((row) => Object.values(row).some((v) => String(v ?? '').trim() !== ''));

        if (rows.length) {
          parsed.push({
            sheetName,
            label: target.label,
            importKey: target.importKey,
            rows,
          });
        }
      }

      if (!parsed.length) {
        toast.error(`No sheet with data in this workbook matches ${group.title}.`);
        return;
      }
      setSheets(parsed);
      setReviewOpen(true);
    } catch (e: any) {
      console.error('Group workbook parse failed', e);
      toast.error(e?.message || 'Could not read this workbook.');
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
        className="h-8 text-xs"
        disabled={busy || !clinicId}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        ) : (
          <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
        )}
        Import group sheet
      </Button>

      {reviewOpen && (
        <WorkbookReviewDialog
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          sheets={sheets}
          clinicId={clinicId}
          clinicName={clinicName}
          title={`Review ${group.title} upload`}
          onImported={onComplete}
        />
      )}
    </>
  );
}
