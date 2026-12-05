import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { canReviseTemporaryId, reviseTemporaryPatientId, type TemporaryPatientId } from '@/lib/patients/temporaryPatientId';

type ReviewRow = TemporaryPatientId & { name: string; hasAppointment: boolean };

export function TemporaryPatientIdReview({ clinicId, patientId, branchId }: { clinicId?: string | null; patientId?: string; branchId?: string | null }) {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => { setDismissed(false); setEdits({}); }, [clinicId, patientId, branchId]);
  const result = useQuery({
    queryKey: ['temporary-patient-ids', clinicId, patientId, branchId],
    enabled: Boolean(clinicId || (patientId && branchId)),
    queryFn: async () => {
      let scope = clinicId;
      if (!scope && branchId) {
        const { data, error } = await supabase.from('clinic_branches').select('clinic_id').eq('id', branchId).single();
        if (error) throw error;
        scope = data.clinic_id;
      }
      if (!scope) throw new Error('Clinic context is required');
      const records: ReviewRow[] = [];
      for (let from = 0; ; from += 1000) {
        let query = supabase.from('clinic_patient_relationships')
          .select('id, patient_id, clinic_patient_id, patient_id_original, patient_id_is_temporary, patient_id_revision_count, patient:profiles!clinic_patient_relationships_patient_id_fkey(full_name)')
          .eq('clinic_id', scope).eq('patient_id_is_temporary', true).is('deleted_at', null).order('id').range(from, from + 999);
        if (patientId) query = query.eq('patient_id', patientId);
        const { data, error } = await query;
        if (error) throw error;
        records.push(...(data || []).map((r) => ({ ...r, name: r.patient?.full_name || 'Patient', hasAppointment: false })));
        if (!data || data.length < 1000) break;
      }
      // Check only the review queue, in bounded chunks; a cancelled visit still counts as an appointment.
      for (let start = 0; start < records.length; start += 100) {
        const chunk = records.slice(start, start + 100);
        const booked = new Set<string>();
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase.from('appointments').select('patient_id').eq('clinic_id', scope)
            .in('patient_id', chunk.map((r) => r.patient_id)).order('id').range(from, from + 999);
          if (error) throw error;
          (data || []).forEach((a) => booked.add(a.patient_id));
          if (!data || data.length < 1000) break;
        }
        chunk.forEach((r) => { r.hasAppointment = booked.has(r.patient_id); });
      }
      return { clinicId: scope, records };
    },
  });

  const save = async (row: ReviewRow) => {
    const scope = result.data?.clinicId;
    if (!scope) return;
    const value = edits[row.id]?.trim();
    if (!value) { toast.error('Enter the permanent clinic patient ID'); return; }
    if (!window.confirm(`Change ${row.name}'s ID from ${row.clinic_patient_id} to ${value}? This temporary-ID correction is allowed once.`)) return;
    setSaving(row.id);
    try {
      await reviseTemporaryPatientId(scope, row.id, value);
      await qc.invalidateQueries({ predicate: (q) => /patient|registry/i.test(String(q.queryKey[0])) });
      toast.success('Permanent patient ID saved');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not update patient ID'); }
    finally { setSaving(null); }
  };

  if (dismissed) return null;
  if (result.isError) return <div className="text-sm text-destructive">Could not check temporary patient IDs. <Button variant="outline" size="sm" onClick={() => result.refetch()}>Retry</Button></div>;
  if (result.isLoading) return <p className="text-sm text-muted-foreground">Checking temporary patient IDs…</p>;
  const records = result.data?.records || [];
  if (patientId && !records.length) return null;
  return <section className="space-y-3">
    {!patientId && !records.length && <p className="text-sm text-muted-foreground">No auto-generated IDs awaiting review.</p>}
    {records.map((row) => {
      const editable = canReviseTemporaryId(row.patient_id_is_temporary, row.patient_id_revision_count, row.hasAppointment);
      return <div key={row.id} className="border-b border-border py-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2"><span className="font-medium text-sm">{row.name}</span><Badge variant="secondary">Auto-generated</Badge><span className="font-mono text-sm">{row.clinic_patient_id}</span></div>
        {row.patient_id_original && <p className="text-xs text-muted-foreground">Original sheet ID: {row.patient_id_original}</p>}
        {editable ? <div className="flex flex-wrap items-center gap-2">
          <Input aria-label={`Permanent ID for ${row.name}`} className="font-mono w-full sm:w-52" placeholder="Permanent clinic ID" value={edits[row.id] || ''} onChange={(e) => setEdits((old) => ({ ...old, [row.id]: e.target.value }))} />
          <Button size="sm" disabled={saving !== null || !edits[row.id]?.trim()} onClick={() => save(row)}>Save ID</Button>
        </div> : <p className="text-xs text-muted-foreground">ID correction locked: an appointment exists or the correction was already used.</p>}
      </div>;
    })}
    {patientId && records.length > 0 && <Button variant="ghost" size="sm" onClick={() => setDismissed(true)}>Continue booking with this ID</Button>}
  </section>;
}