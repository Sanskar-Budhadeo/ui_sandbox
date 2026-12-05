import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Heart, Thermometer, Activity, Scale, Wind, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { toast } from 'sonner';
import { resolveVitalsContext, resolveVitalsClinicId } from '@/lib/vitalsContext';
import { TodayPatientQueue } from '@/components/shared/TodayPatientQueue';
import { StaffTaskBoard } from '../components/StaffTaskBoard';

/**
 * One Vitals Station for nurses, paramedics and therapists.
 * The field set is driven by the role: paramedics record a quick triage subset,
 * nurses and therapists record the full set. Replaces the two near-identical
 * NurseStation / ParamedicDashboard screens.
 */

interface VitalsForm {
  blood_pressure_systolic: string;
  blood_pressure_diastolic: string;
  pulse_rate: string;
  temperature: string;
  weight: string;
  height: string;
  spo2: string;
  respiratory_rate: string;
  notes: string;
}

const emptyVitals: VitalsForm = {
  blood_pressure_systolic: '',
  blood_pressure_diastolic: '',
  pulse_rate: '',
  temperature: '',
  weight: '',
  height: '',
  spo2: '',
  respiratory_rate: '',
  notes: '',
};

type FieldKey = Exclude<keyof VitalsForm, 'notes'>;

const ALL_FIELDS: { key: FieldKey; label: string; unit: string; icon: any; placeholder: string }[] = [
  { key: 'blood_pressure_systolic', label: 'Systolic BP', unit: 'mmHg', icon: Heart, placeholder: '120' },
  { key: 'blood_pressure_diastolic', label: 'Diastolic BP', unit: 'mmHg', icon: Heart, placeholder: '80' },
  { key: 'pulse_rate', label: 'Pulse rate', unit: 'bpm', icon: Activity, placeholder: '72' },
  { key: 'temperature', label: 'Temperature', unit: '°F', icon: Thermometer, placeholder: '98.6' },
  { key: 'spo2', label: 'SpO2', unit: '%', icon: Wind, placeholder: '98' },
  { key: 'respiratory_rate', label: 'Respiratory rate', unit: '/min', icon: Wind, placeholder: '16' },
  { key: 'weight', label: 'Weight', unit: 'kg', icon: Scale, placeholder: '70' },
  { key: 'height', label: 'Height', unit: 'cm', icon: Scale, placeholder: '170' },
];

/** Quick triage subset used by paramedics. */
const QUICK_FIELD_KEYS: FieldKey[] = [
  'blood_pressure_systolic',
  'blood_pressure_diastolic',
  'pulse_rate',
  'temperature',
  'spo2',
];

const titleForRole = (role?: string | null) => {
  if (role === 'paramedic') return { title: 'Paramedic Station', subtitle: 'Quick vitals and triage' };
  if (role === 'therapist') return { title: 'Therapy Station', subtitle: 'Vitals and session preparation' };
  return { title: 'Vitals Station', subtitle: 'Vitals recording and patient preparation' };
};

export const VitalsStation = () => {
  const { staffProfile } = useStaffAuth();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const role = staffProfile?.staff_role;
  const isQuickMode = role === 'paramedic';

  const [vitals, setVitals] = useState<VitalsForm>(emptyVitals);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [vitalsPatient, setVitalsPatient] = useState<{ patientId: string; appointmentId: string } | null>(null);

  const fields = useMemo(
    () => (isQuickMode ? ALL_FIELDS.filter((f) => QUICK_FIELD_KEYS.includes(f.key)) : ALL_FIELDS),
    [isQuickMode],
  );
  const { title, subtitle } = titleForRole(role);

  const handleRecordVitals = (patientId: string, appointmentId: string) => {
    setVitalsPatient({ patientId, appointmentId });
    setVitals(emptyVitals);
    setDialogOpen(true);
  };

  const num = (value: string, float = false) => {
    if (!value) return null;
    const parsed = float ? parseFloat(value) : parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const handleSaveVitals = async () => {
    if (!vitalsPatient || saving) return;
    setSaving(true);
    try {
      const clinicId = await resolveVitalsClinicId({
        patientId: vitalsPatient.patientId,
        appointmentId: vitalsPatient.appointmentId,
        fallbackClinicId: staffProfile?.clinic_id ?? null,
      });

      if (!clinicId) {
        toast.error('Could not identify the clinic for this visit. Open the patient from the clinic calendar and try again.');
        return;
      }

      const { tokenId, sessionId } = await resolveVitalsContext({
        patientId: vitalsPatient.patientId, appointmentId: vitalsPatient.appointmentId, clinicId,
      });

      if (!vitalsPatient.appointmentId && !tokenId && !sessionId) {
        toast.error('This patient has no active visit today. Check them in first, then record vitals.');
        return;
      }

      const { error } = await supabase.from('patient_vitals').insert({
        patient_id: vitalsPatient.patientId,
        clinic_id: clinicId,
        appointment_id: vitalsPatient.appointmentId || null,
        token_id: tokenId,
        session_id: sessionId,


        blood_pressure_systolic: num(vitals.blood_pressure_systolic),
        blood_pressure_diastolic: num(vitals.blood_pressure_diastolic),
        pulse_rate: num(vitals.pulse_rate),
        temperature: num(vitals.temperature, true),
        weight: num(vitals.weight, true),
        height: num(vitals.height, true),
        oxygen_saturation: num(vitals.spo2),
        respiratory_rate: num(vitals.respiratory_rate),
        notes: vitals.notes || null,
        recorded_by: staffProfile?.user_id,
      } as any);

      if (error) throw error;

      toast.success('Vitals recorded');
      queryClient.invalidateQueries({ queryKey: ['vitals-status'] });
      setDialogOpen(false);
      setVitalsPatient(null);
    } catch (error) {
      console.error('Error saving vitals:', error);
      toast.error((error as any)?.message || 'Failed to save vitals');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">{title}</h1>
        <p className="text-muted-foreground">{subtitle}</p>
      </div>

      <StaffTaskBoard />

      {staffProfile?.branch_id && (
        <TodayPatientQueue
          branchId={staffProfile.branch_id}
          staffRole={staffProfile.staff_role as any}
          onRecordVitals={handleRecordVitals}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{isQuickMode ? 'Record quick vitals' : 'Record vitals'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            {fields.map((field) => (
              <div key={field.key} className="space-y-2">
                <Label className="flex items-center gap-2">
                  <field.icon className="h-4 w-4 text-muted-foreground" />
                  {field.label}
                </Label>
                <div className="flex">
                  <Input
                    type="number"
                    placeholder={field.placeholder}
                    value={vitals[field.key]}
                    onChange={(e) => setVitals((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="rounded-r-none"
                  />
                  <span className="inline-flex items-center rounded-r-md border border-l-0 bg-muted px-3 text-sm text-muted-foreground">
                    {field.unit}
                  </span>
                </div>
              </div>
            ))}
            <div className="col-span-2 space-y-2">
              <Label>Notes {isQuickMode ? '(triage / emergency)' : '(optional)'}</Label>
              <Textarea
                value={vitals.notes}
                onChange={(e) => setVitals((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder={isQuickMode ? 'Anything the doctor should know immediately' : 'Observations for the doctor'}
                rows={3}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSaveVitals} disabled={saving}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Save vitals
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VitalsStation;
