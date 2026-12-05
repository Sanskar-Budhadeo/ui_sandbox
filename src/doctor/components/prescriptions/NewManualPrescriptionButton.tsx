import { useClinic } from '@/hooks/useClinic';
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PencilLine, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';

interface Props { doctorId?: string; onCreated?: () => void; }

/** "+ New / Manual Prescription" on the Prescriptions head: pick a patient, then open a blank Rx. */
export const NewManualPrescriptionButton: React.FC<Props> = ({ doctorId, onCreated }) => {
  const [pickOpen, setPickOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<{ id: string; full_name: string | null; phone: string | null }[]>([]);
  const [loading, setLoading] = useState(false);
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(null);
  const [clinicId, setClinicId] = useState<string | undefined>();
  // Prefer the portal's current clinic so multi-clinic doctors never mix clinics.
  const { clinic: currentClinic } = useClinic();
  useEffect(() => { if (currentClinic?.id) setClinicId(currentClinic.id); }, [currentClinic?.id]);

  // The editor loads the clinic's procedure and lab-test lists only when it knows the clinic.
  useEffect(() => {
    if (!pickOpen || clinicId) return;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) return;
      const [{ data: dp }, { data: ca }, { data: bs }] = await Promise.all([
        supabase.from('doctor_profiles').select('clinic_id').eq('user_id', uid).not('clinic_id', 'is', null).limit(1),
        supabase.from('clinic_admins').select('clinic_id').eq('user_id', uid).limit(1),
        (supabase as any).from('branch_staff').select('clinic_id').eq('user_id', uid).eq('is_active', true).limit(1),
      ]);
      const id = (dp as any)?.[0]?.clinic_id || (ca as any)?.[0]?.clinic_id || (bs as any)?.[0]?.clinic_id;
      if (id) setClinicId(id);
    })().catch(() => {});
  }, [pickOpen, clinicId]);

  useEffect(() => {
    if (!pickOpen || q.trim().length < 2) { setRows([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      const term = q.trim().replace(/[,%()*]/g, ' ').trim();
      try {
        // Profiles are RLS-scoped, so search through the doctor's clinic/patient links instead
        const { data: auth } = await supabase.auth.getUser();
        const uid = auth.user?.id;
        const orFilter = `full_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`;
        const found = new Map<string, { id: string; full_name: string | null; phone: string | null }>();
        const clinicIds = new Set<string>();
        const docIds = new Set<string>([doctorId, uid].filter(Boolean) as string[]);
        if (uid) {
          const [{ data: dp }, { data: ca }] = await Promise.all([
            supabase.from('doctor_profiles').select('id, clinic_id').eq('user_id', uid),
            supabase.from('clinic_admins').select('clinic_id').eq('user_id', uid),
          ]);
          (dp || []).forEach((r: any) => r?.id && docIds.add(r.id));
          [...(dp || []), ...(ca || [])].forEach((r: any) => r?.clinic_id && clinicIds.add(r.clinic_id));
        }
        if (currentClinic?.id) { clinicIds.clear(); clinicIds.add(currentClinic.id); }
        if (clinicIds.size) {
          const { data } = await supabase
            .from('clinic_patient_relationships')
            .select('patient:profiles!clinic_patient_relationships_patient_id_fkey!inner(id, full_name, phone)')
            .in('clinic_id', [...clinicIds])
            .is('deleted_at', null)
            .or(orFilter, { referencedTable: 'patient' })
            .limit(30);
          (data || []).forEach((r: any) => r.patient?.id && found.set(r.patient.id, r.patient));
        }
        setRows([...found.values()].slice(0, 15));
      } catch (e) {
        console.error('Manual Rx patient search failed', e);
        setRows([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q, pickOpen, doctorId, currentClinic?.id]);

  return (
    <>
      <Button size="sm" className="h-auto px-3" onClick={() => setPickOpen(true)} disabled={!doctorId}>
        <PencilLine className="w-3 h-3 mr-1" /> New / Manual Rx
      </Button>
      <Dialog open={pickOpen} onOpenChange={setPickOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Select patient for manual prescription</DialogTitle></DialogHeader>
          <Input autoFocus placeholder="Type patient name or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="max-h-72 overflow-auto space-y-1">
            {loading && <div className="flex items-center gap-2 text-xs text-muted-foreground p-2"><Loader2 className="h-3 w-3 animate-spin" />Searching…</div>}
            {!loading && q.trim().length >= 2 && rows.length === 0 && <p className="text-xs text-muted-foreground p-2">No patients found.</p>}
            {rows.map((r) => (
              <button key={r.id} type="button" className="w-full text-left px-3 py-2 rounded-md hover:bg-accent"
                onClick={() => { setPatient({ id: r.id, name: r.full_name || 'Patient' }); setPickOpen(false); }}>
                <p className="text-sm font-medium">{r.full_name || 'Unnamed'}</p>
                {r.phone && <p className="text-xs text-muted-foreground">{r.phone}</p>}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      {patient && doctorId && (
        <QuickPrescriptionDialog
          open={!!patient}
          onOpenChange={(o) => { if (!o) { setPatient(null); onCreated?.(); } }}
          patientId={patient.id}
          patientName={patient.name}
          doctorId={doctorId}
          clinicId={clinicId}
          initialTab="manual"
        />
      )}
    </>
  );
};
