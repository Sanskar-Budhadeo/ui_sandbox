import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Heart, Activity, Thermometer, Wind, Scale, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { resolveVitalsContext, fetchLatestVitals, resolveVitalsClinicId } from '@/lib/vitalsContext';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

type Field = { key: string; label: string; unit: string; icon: any; placeholder: string; parse: 'int' | 'float' };

const FIELDS: Field[] = [
  { key: 'blood_pressure_systolic', label: 'Systolic BP', unit: 'mmHg', icon: Heart, placeholder: '120', parse: 'int' },
  { key: 'blood_pressure_diastolic', label: 'Diastolic BP', unit: 'mmHg', icon: Heart, placeholder: '80', parse: 'int' },
  { key: 'pulse_rate', label: 'Pulse', unit: 'bpm', icon: Activity, placeholder: '72', parse: 'int' },
  { key: 'oxygen_saturation', label: 'SpO₂', unit: '%', icon: Wind, placeholder: '98', parse: 'int' },
  { key: 'temperature', label: 'Temperature', unit: '°F', icon: Thermometer, placeholder: '98.6', parse: 'float' },
  { key: 'respiratory_rate', label: 'Resp Rate', unit: '/min', icon: Wind, placeholder: '16', parse: 'int' },
  { key: 'weight', label: 'Weight', unit: 'kg', icon: Scale, placeholder: '70', parse: 'float' },
  { key: 'height', label: 'Height', unit: 'cm', icon: Scale, placeholder: '170', parse: 'float' },
];

export const VitalsStepModal: React.FC<StepModalProps> = ({ open, onClose, patientId, appointmentId, onCompleted, onSkip }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clinic } = useClinic();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  const set = (k: string, v: string) => setValues((p) => ({ ...p, [k]: v }));

  // Pre-fill existing vitals if available for this appointment or patient today
  React.useEffect(() => {
    setValues({});
    if (!open || !clinic?.id) return;
    let cancelled = false;
    (async () => {
      const existing = await fetchLatestVitals({ patientId, appointmentId, clinicId: clinic.id });
      if (cancelled || !existing) return;
      const initial: Record<string, string> = {};
      for (const f of FIELDS) {
        const val = (existing as any)[f.key];
        if (val != null) initial[f.key] = String(val);
      }
      setValues((prev) => ({ ...initial, ...prev }));
    })();
    return () => { cancelled = true; };
  }, [open, patientId, appointmentId, clinic?.id]);

  const save = async () => {
    if (saving) return;
    const hasAny = FIELDS.some((f) => values[f.key]);
    if (!hasAny) {
      toast.error('Enter at least one vital');
      return;
    }
    setSaving(true);

    try {
    const clinicId = await resolveVitalsClinicId({ patientId, appointmentId, fallbackClinicId: clinic?.id });
    if (!clinicId) throw new Error('Select the clinic for this visit');
    const { tokenId, sessionId } = await resolveVitalsContext({ patientId, appointmentId, clinicId });
    const { data: auth } = await supabase.auth.getUser();

    const payload: any = {
      patient_id: patientId,
      clinic_id: clinicId,
      appointment_id: appointmentId ?? null,
      token_id: tokenId,
      session_id: sessionId,
      recorded_by: auth?.user?.id ?? null,
      bmi: bmi ? parseFloat(bmi) : null,
    };
    for (const f of FIELDS) {
      const raw = values[f.key];
      payload[f.key] = raw ? (f.parse === 'int' ? parseInt(raw) : parseFloat(raw)) : null;
    }
    const { error } = await supabase.from('patient_vitals').insert(payload);

    setSaving(false);
    if (error) {
      toast.error(`Failed: ${error.message}`);
      return;
    }
    toast.success('Vitals recorded');
    queryClient.invalidateQueries({ queryKey: ['vitals-status'] });
    onCompleted();
    onClose();
    } catch (error: any) {
      toast.error(error?.message || "Failed to record vitals");
    } finally {
      setSaving(false);
    }
  };

  const bmi = (() => {
    const w = parseFloat(values.weight || '');
    const h = parseFloat(values.height || '');
    if (!w || !h) return null;
    const m = h / 100;
    return (w / (m * m)).toFixed(1);
  })();

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[200] bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-[50%] top-[50%] z-[201] flex flex-col w-full max-w-2xl max-h-[90svh] overflow-y-auto translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg sm:rounded-lg",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          )}
        >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-scoring-poor" /> Record Vitals
          </DialogTitle>
          <DialogDescription>Capture vitals for this visit. Leave blank what's not measured.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-2">
          {FIELDS.map((f, idx) => (
            <div key={f.key} className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs">
                <f.icon className="h-3.5 w-3.5 text-muted-foreground" /> {f.label}
              </Label>
              <div className="flex">
                <Input
                  ref={(el) => { inputRefs.current[idx] = el; }}
                  type="number"
                  inputMode="decimal"
                  placeholder={f.placeholder}
                  value={values[f.key] || ''}
                  onChange={(e) => set(f.key, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (idx < FIELDS.length - 1) {
                        inputRefs.current[idx + 1]?.focus();
                      } else {
                        save();
                      }
                    }
                  }}
                  className="rounded-r-none h-9"
                />
                <span className="inline-flex items-center px-2.5 bg-muted border border-l-0 rounded-r-md text-xs text-muted-foreground">
                  {f.unit}
                </span>
              </div>
            </div>
          ))}
          {bmi && (
            <div className="col-span-2 rounded-md bg-muted/40 px-3 py-2 text-xs flex items-center justify-between">
              <span className="text-muted-foreground">BMI (auto)</span>
              <span className="font-medium text-foreground tabular-nums">{bmi}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
            onClick={() => {
              onClose();
              navigate(`/doctor/dermasheet/${appointmentId}?focus=vitals`);
            }}
          >
            <ExternalLink className="h-3 w-3 mr-1" /> Open full page
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            {onSkip && (
              <Button variant="secondary" onClick={() => { onSkip(); onClose(); }} disabled={saving}>Skip</Button>
            )}
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
              Save Vitals
            </Button>
          </div>
        </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default VitalsStepModal;
