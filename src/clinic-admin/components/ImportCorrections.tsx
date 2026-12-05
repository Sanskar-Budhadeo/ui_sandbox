import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { correctionInputs, type CorrectionInput, type CorrectionResult } from '../lib/importCorrections';
import type { ClassifiedPatientRow } from '../lib/patientImportDeduplicator';
import { toast } from 'sonner';

export function ImportCorrections({ clinicId, rows, disabled, onSaved }: { clinicId: string; rows: ClassifiedPatientRow[]; disabled: boolean; onSaved: () => void }) {
  const [results, setResults] = useState<CorrectionResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState('');
  const [previewInputs, setPreviewInputs] = useState<CorrectionInput[]>([]);
  const [overwriteReviewed, setOverwriteReviewed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const run = async (apply: boolean) => {
    if (busy || disabled || (apply && !confirmed)) return;
    const inputs = apply ? previewInputs : correctionInputs(rows).map(r => ({ ...r, overwrite_reviewed: overwriteReviewed }));
    if (!apply) setPreviewInputs(inputs);
    const selected = apply ? inputs.filter(r => selectedIds.includes(r.clinic_patient_id) && results.some(p => p.clinic_patient_id === r.clinic_patient_id && p.status === 'review'))
      .map(r => ({ ...r, expected: results.find(p => p.clinic_patient_id === r.clinic_patient_id)?.before })) : inputs;
    setBusy(true); setConfirmed(false);
    const next: CorrectionResult[] = [];
    try {
      for (let i = 0; i < selected.length; i += 50) {
        setProgress(`${Math.min(i + 50, selected.length)} / ${selected.length}`);
        const { data, error } = await supabase.rpc('correct_incomplete_import_patients', { p_clinic_id: clinicId, p_rows: selected.slice(i, i + 50), p_apply: apply });
        if (error) throw error;
        next.push(...(data as unknown as CorrectionResult[]));
        setResults([...next]);
      }
      if (!apply) setSelectedIds([]);
      if (apply) { toast.success(`${next.filter(r => r.status === 'updated').length} patients corrected`); onSaved(); }
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not check corrections; recheck before retrying'); }
    finally { setBusy(false); setProgress(''); }
  };
  const reviewCount = results.filter(r => r.status === 'review').length;
  const selectedCount = results.filter(r => r.status === 'review' && selectedIds.includes(r.clinic_patient_id)).length;
  return <section className="space-y-3 border-t border-border pt-3" aria-label="Incomplete patient corrections">
    <div className="flex flex-wrap items-center gap-3"><Button variant="outline" disabled={busy || disabled} onClick={() => void run(false)}>Check incomplete patients</Button>{progress && <span role="status">{progress}</span>}</div>
    <label className="flex items-center gap-2 text-sm"><Checkbox checked={overwriteReviewed} disabled={busy || disabled} onCheckedChange={v => { setOverwriteReviewed(v === true); setResults([]); setConfirmed(false); setSelectedIds([]); }} />Review replacements for incorrect saved DOB, phone or email</label>
    {results.length > 0 && <>
      <p className="text-sm text-muted-foreground">{reviewCount} corrections · {results.filter(r => r.status === 'unchanged').length} unchanged · {results.filter(r => r.status === 'error').length} need individual review</p>
      <div className="max-h-80 overflow-auto"><Table className="min-w-[640px]"><TableHeader><TableRow><TableHead>Select</TableHead><TableHead>Patient ID</TableHead><TableHead>Patient</TableHead><TableHead>Current details</TableHead><TableHead>Corrections / result</TableHead></TableRow></TableHeader><TableBody>{results.map((r, i) => <TableRow key={`${r.clinic_patient_id}-${i}`}><TableCell>{r.status === 'review' && <Checkbox aria-label={`Select corrections for ${r.clinic_patient_id}`} disabled={busy || disabled} checked={selectedIds.includes(r.clinic_patient_id)} onCheckedChange={v => { setConfirmed(false); setSelectedIds(ids => v === true ? [...ids, r.clinic_patient_id] : ids.filter(id => id !== r.clinic_patient_id)); }} />}</TableCell><TableCell>{r.clinic_patient_id}</TableCell><TableCell>{r.full_name}</TableCell><TableCell>{r.before && Object.entries(r.before).map(([k, v]) => <p key={k} className="break-words">{k.replace(/_/g, ' ')}: {String(v ?? 'Missing')}</p>)}</TableCell><TableCell>{r.status === 'review' ? Object.entries(r.changes ?? {}).map(([k, v]) => <p key={k} className="break-words">{k.replace(/_/g, ' ')}: {String(v)}</p>) : r.error ?? r.status}</TableCell></TableRow>)}</TableBody></Table></div>
      {reviewCount > 0 && <div className="flex flex-wrap items-center gap-3"><label className="flex gap-2 items-center text-sm"><Checkbox className="shrink-0" checked={confirmed} disabled={busy || disabled || selectedCount === 0} onCheckedChange={v => setConfirmed(v === true)} />I confirm the selected field replacements</label><Button disabled={!confirmed || busy || disabled || selectedCount === 0} onClick={() => void run(true)}>Apply {selectedCount} corrections</Button></div>}
    </>}
  </section>;
}