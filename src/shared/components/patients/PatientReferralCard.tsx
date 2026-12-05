import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, Save, X, Users } from 'lucide-react';
import { toast } from 'sonner';
import { ReferralDisplay, ReferralFields } from './ReferralFields';
import { emptyReferral, fetchClinicPatientReferral, saveClinicPatientReferral, type ReferralValue } from '@/lib/patients/patientReferral';

/** Shows and edits "Referred by" (patient / doctor) for the signed-in user's clinic. */
export function PatientReferralCard({ patientId, clinicId: clinicIdProp }: { patientId: string; clinicId?: string | null }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState<ReferralValue>(emptyReferral);
  const [saving, setSaving] = useState(false);

  const { data: clinicId } = useQuery({
    queryKey: ['current-user-clinic-id', clinicIdProp],
    queryFn: async () => {
      if (clinicIdProp) return clinicIdProp;
      const { data } = await supabase.rpc('current_user_clinic_id');
      return (data as string | null) || null;
    },
  });

  const { data: info } = useQuery({
    queryKey: ['patient-referral', clinicId, patientId],
    enabled: !!clinicId,
    queryFn: () => fetchClinicPatientReferral(clinicId!, patientId),
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ['clinic-doctors-referral', clinicId],
    enabled: !!clinicId && editing,
    queryFn: async () => {
      const { data } = await supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId!);
      const ids = (data || []).map((d: any) => d.user_id).filter(Boolean);
      if (!ids.length) return [];
      const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', ids);
      return (profs || []).map(p => ({ user_id: p.id, full_name: p.full_name || 'Doctor' }));
    },
  });

  if (!clinicId) return null;

  const save = async () => {
    setSaving(true);
    try {
      await saveClinicPatientReferral({ clinicId, patientId, value });
      toast.success('Referral saved');
      setEditing(false);
      qc.invalidateQueries({ queryKey: ['patient-referral', clinicId, patientId] });
    } catch (e: any) {
      toast.error(e?.message || 'Could not save referral');
    } finally { setSaving(false); }
  };

  return (
    <Card>
      <CardHeader className="py-3 flex flex-row items-center justify-between">
        <CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4 text-primary" />Referral</CardTitle>
        {editing ? (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)} aria-label="Cancel"><X className="h-3.5 w-3.5" /></Button>
            <Button size="sm" onClick={save} disabled={saving}><Save className="h-3.5 w-3.5 mr-1" />Save</Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => {
            setValue(emptyReferral);
            setEditing(true);
          }} aria-label="Edit referral"><Pencil className="h-3.5 w-3.5" /></Button>
        )}
      </CardHeader>
      <CardContent>
        {editing
          ? <ReferralFields clinicId={clinicId} doctors={doctors} value={value} onChange={setValue} excludePatientId={patientId} />
          : (info ? <ReferralDisplay info={info} /> : <span className="text-xs text-muted-foreground">No referral recorded</span>)}
      </CardContent>
    </Card>
  );
}
