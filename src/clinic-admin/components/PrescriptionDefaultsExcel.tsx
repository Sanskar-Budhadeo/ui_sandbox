import { loadFormularyDefaultsForExport } from '@/lib/inventory/formularyDefaultsExport';
import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Download, FileUp, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';

const COLS = [
  ['Category', 'category'],
  ['Dosage', 'default_dosage'],
  ['Frequency', 'default_frequency'],
  ['Timing', 'default_timing'],
  ['Duration', 'default_duration'],
  ['Instructions', 'default_instructions'],
  ['How to apply', 'default_application_method'],
  ['Precautions', 'default_precautions'],
  ['Description', 'description'],
] as const;

interface Props {
  clinicId?: string;
  brands: any[];
  generics: any[];
  onDone?: () => void;
}

/** Export every medicine with its prescription defaults to one Excel sheet, and import the filled sheet back in bulk. */
export function PrescriptionDefaultsExcel({ clinicId, brands, generics, onDone }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  const exportSheet = async () => {
    if (!clinicId) return;
    setBusy('export');
    try {
      const [{ data: existingData, error: defErr }, { data: formularyMeds, error: medErr }] = await Promise.all([
        fetchAllRows(
          supabase
            .from('clinic_medication_defaults' as any)
            .select('*')
            .eq('clinic_id', clinicId)
            .order('id')
        ),
        loadFormularyDefaultsForExport(clinicId),
      ]);
      if (defErr) throw defErr;
      if (medErr) throw medErr;

      const existing = existingData || [];
      const byKey = new Map(existing.map((d: any) => [d.medicine_key, d]));
      const seen = new Set<string>();
      const rows: Record<string, string>[] = [];
      const add = (
        name: string,
        type: string,
        generic: string,
        strength: string,
        fallbackDefaults: Record<string, string | null | undefined> = {},
      ) => {
        const key = (name || '').trim().toLowerCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        const d: any = byKey.get(key) || {};
        const r: Record<string, string> = { 'Medicine Name': name.trim(), Type: type, 'Generic / Salt': generic || '', Strength: strength || '' };
        COLS.forEach(([h, f]) => { r[h] = d[f] || fallbackDefaults[f] || ''; });
        rows.push(r);
      };
      (formularyMeds || []).forEach((m: any) =>
        add(m.name, 'Clinic Formulary', m.generic_name || '', '', {
          default_dosage: m.default_dosage,
          default_frequency: m.default_frequency,
          default_timing: m.default_timing,
          default_duration: m.default_duration,
          default_instructions: m.instructions,
        })
      );
      brands.forEach((b) => add(b.brand_name, 'Brand', b.drug_master?.generic_name || b.drug_master?.drug_name || '', b.strength || ''));
      generics.forEach((g) => add(g.drug_name, 'Generic', g.generic_name || '', g.strength || ''));
      existing.forEach((d: any) => add(d.medicine_name, 'Other', '', ''));

      const ws = XLSX.utils.json_to_sheet(rows, { header: ['Medicine Name', 'Type', 'Generic / Salt', 'Strength', ...COLS.map(([h]) => h)] });
      ws['!cols'] = [30, 10, 24, 12, 16, 18, 14, 18, 12, 48, 36, 36, 30].map((wch) => ({ wch }));
      const help = XLSX.utils.aoa_to_sheet([
        ['How to use this template'],
        ['1. Fill in Dosage, Frequency, Timing, Duration, Instructions, How to apply and Precautions for each medicine.'],
        ['2. Do not change the "Medicine Name" column — it is used to match the medicine.'],
        ['   Category groups medicines on the prescription (e.g. Acne, Hair Care, Oral, Sun Protection).'],
        ['   Instructions: put each choice on its own line (Alt+Enter) or separate with | — doctors pick one from a dropdown.'],
        ['3. Leave a cell empty to keep it blank. Rows with all fields empty are skipped.'],
        ['4. Save the file and use "Import defaults" to upload it.'],
        ['Examples: Dosage "1 tablet" · Frequency "1-0-1" · Timing "After food" · Duration "7 days"'],
      ]);
      help['!cols'] = [{ wch: 110 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Prescription Defaults');
      XLSX.utils.book_append_sheet(wb, help, 'Instructions');
      XLSX.writeFile(wb, `Medicine_Prescription_Defaults_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(`Exported ${rows.length} medicines`);
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    } finally {
      setBusy(null);
    }
  };

  const importSheet = async (file: File) => {
    if (!clinicId) return;
    setBusy('import');
    try {
      const wb = XLSX.read(await file.arrayBuffer());
      const ws = wb.Sheets['Prescription Defaults'] || wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
      const now = new Date().toISOString();
      const map = new Map<string, any>();
      let skipped = 0;
      for (const r of raw) {
        const name = String(r['Medicine Name'] ?? '').trim();
        if (!name) { skipped++; continue; }
        const row: any = { clinic_id: clinicId, medicine_key: name.toLowerCase(), medicine_name: name, updated_at: now };
        let any = false;
        COLS.forEach(([h, f]) => { const v = String(r[h] ?? '').trim(); row[f] = v || null; if (v) any = true; });
        if (!any) { skipped++; continue; }
        map.set(row.medicine_key, row);
      }
      const rows = Array.from(map.values());
      if (!rows.length) { toast.error('No filled rows found in the file'); return; }
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await supabase.from('clinic_medication_defaults' as any).upsert(rows.slice(i, i + 500), { onConflict: 'clinic_id,medicine_key' });
        if (error) throw error;
      }
      toast.success(`Saved prescription defaults for ${rows.length} medicines${skipped ? ` (${skipped} empty rows skipped)` : ''}`);
      onDone?.();
    } catch (e: any) {
      toast.error(e.message || 'Import failed');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <Button size="sm" variant="outline" disabled={!clinicId || !!busy} onClick={exportSheet}>
        {busy === 'export' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />} Export defaults
      </Button>
      <Button size="sm" variant="outline" disabled={!clinicId || !!busy} onClick={() => fileRef.current?.click()}>
        {busy === 'import' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileUp className="h-4 w-4 mr-1" />} Import defaults
      </Button>
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && importSheet(e.target.files[0])} />
    </>
  );
}
