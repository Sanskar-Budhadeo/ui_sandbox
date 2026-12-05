import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HeartPulse, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { resolveVitalsContext } from '@/lib/vitalsContext';

export interface QuickVitalsValues {
  bp_sys?: string;
  bp_dia?: string;
  pulse?: string;
  temperature?: string;
  spo2?: string;
  respiratory_rate?: string;
  weight?: string;
  height?: string;
  bmi?: string;
  notes?: string;
}

interface CommonProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  clinicId?: string;
  recordedBy?: string;
  initialValues?: QuickVitalsValues;
  sessionId?: string;
}

type Props =
  | (CommonProps & {
      mode: 'case_sheet';
      onSaveToCaseSheet: (vitals: Record<string, string>) => void;
      appointmentId?: string;
    })
  | (CommonProps & {
      mode: 'patient_vitals';
      appointmentId?: string;
      onSaved?: () => void;
    });

const calcBmi = (w?: string, h?: string) => {
  const wn = parseFloat(w || '');
  const hn = parseFloat(h || '');
  if (!wn || !hn) return '';
  const hm = hn / 100;
  const b = wn / (hm * hm);
  return Number.isFinite(b) ? b.toFixed(1) : '';
};

const Field: React.FC<{
  label: string; value?: string; onChange: (v: string) => void; placeholder?: string; unit?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  inputRef?: (el: HTMLInputElement | null) => void;
  readOnly?: boolean;
}> = ({ label, value, onChange, placeholder, unit, onKeyDown, inputRef, readOnly }) => (
  <div className="space-y-1">
    <Label className="text-xs text-muted-foreground">{label}{unit ? ` (${unit})` : ''}</Label>
    <Input
      ref={inputRef}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      readOnly={readOnly}
      tabIndex={readOnly ? -1 : undefined}
      className="h-9"
    />
  </div>
);


export const QuickVitalsDialog: React.FC<Props> = (props) => {
  const { open, onOpenChange, patientId, clinicId, recordedBy, initialValues, mode } = props;
  const queryClient = useQueryClient();
  const [v, setV] = useState<QuickVitalsValues>(initialValues || {});
  const [saving, setSaving] = useState(false);
  const fieldRefs = React.useRef<Record<string, HTMLInputElement | null>>({});

  const handleEnterNext = (nextKey?: string) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (nextKey && fieldRefs.current[nextKey]) {
        fieldRefs.current[nextKey]?.focus();
      } else {
        handleSave();
      }
    }
  };

  useEffect(() => {
    setV({});
    if (!open || !clinicId) return;
    let cancelled = false;
    // Pre-fill from latest patient_vitals on open if no initialValues provided
    if (initialValues && Object.keys(initialValues).length > 0) {
      setV(initialValues);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from('patient_vitals')
        .select('*')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cancelled) return;
      if (data) {
        setV({
          bp_sys: data.blood_pressure_systolic != null ? String(data.blood_pressure_systolic) : '',
          bp_dia: data.blood_pressure_diastolic != null ? String(data.blood_pressure_diastolic) : '',
          pulse: data.pulse_rate != null ? String(data.pulse_rate) : '',
          temperature: data.temperature != null ? String(data.temperature) : '',
          spo2: data.oxygen_saturation != null ? String(data.oxygen_saturation) : '',
          respiratory_rate: data.respiratory_rate != null ? String(data.respiratory_rate) : '',
          weight: data.weight != null ? String(data.weight) : '',
          height: data.height != null ? String(data.height) : '',
          bmi: data.bmi != null ? String(data.bmi) : '',
          notes: data.notes || '',
        });
      } else {
        setV({});
      }
    })();
    return () => { cancelled = true; };
  }, [open, patientId, clinicId, initialValues]);

  const update = (patch: Partial<QuickVitalsValues>) => {
    setV((prev) => {
      const next = { ...prev, ...patch };
      if (patch.weight !== undefined || patch.height !== undefined) {
        const auto = calcBmi(next.weight, next.height);
        if (auto) next.bmi = auto;
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (saving) return;
    const appointmentId = (props as any).appointmentId || null;
    const sessionId = (props as any).sessionId || null;
    setSaving(true);
    try {
      // Resolve visit context: clinic_token and/or scan session
      const { tokenId: resolvedTokenId, sessionId: resolvedSessionId } = await resolveVitalsContext({
        patientId,
        clinicId,
        appointmentId,
        sessionId,
      });

      if (mode === 'case_sheet') {
        const out: Record<string, string> = {};
        if (v.bp_sys || v.bp_dia) out.bp = `${v.bp_sys || ''}/${v.bp_dia || ''}`;
        if (v.pulse) out.pulse = v.pulse;
        if (v.temperature) out.temperature = v.temperature;
        if (v.spo2) out.spo2 = v.spo2;
        if (v.respiratory_rate) out.respiratory_rate = v.respiratory_rate;
        if (v.weight) out.weight = v.weight;
        if (v.height) out.height = v.height;
        if (v.bmi) out.bmi = v.bmi;
        if (v.notes) out.notes = v.notes;
        // Also log to patient_vitals so trends/visits stay consistent
        if (clinicId) {
          const { error } = await supabase.from('patient_vitals').insert({
            clinic_id: clinicId,
            patient_id: patientId,
            recorded_by: recordedBy,
            token_id: resolvedTokenId,
            appointment_id: appointmentId,
            session_id: resolvedSessionId,

            blood_pressure_systolic: v.bp_sys ? parseInt(v.bp_sys) : null,
            blood_pressure_diastolic: v.bp_dia ? parseInt(v.bp_dia) : null,
            pulse_rate: v.pulse ? parseInt(v.pulse) : null,
            temperature: v.temperature ? parseFloat(v.temperature) : null,
            oxygen_saturation: v.spo2 ? parseInt(v.spo2) : null,
            respiratory_rate: v.respiratory_rate ? parseInt(v.respiratory_rate) : null,
            weight: v.weight ? parseFloat(v.weight) : null,
            height: v.height ? parseFloat(v.height) : null,
            bmi: v.bmi ? parseFloat(v.bmi) : null,
            notes: v.notes || null,
          } as any);
          if (error) throw error;
        }
        props.onSaveToCaseSheet(out);
        queryClient.invalidateQueries({ queryKey: ['vitals-status'] });
        queryClient.invalidateQueries({ queryKey: ['patient-vitals', patientId] });
        toast.success('Vitals saved');
        onOpenChange(false);
        return;
      }

      // patient_vitals mode (calendar)
      if (!clinicId) {
        toast.error('Missing clinic context');
        return;
      }
      const { error } = await supabase.from('patient_vitals').insert({
        clinic_id: clinicId,
        patient_id: patientId,
        recorded_by: recordedBy,
        token_id: resolvedTokenId,
        appointment_id: appointmentId,
        session_id: resolvedSessionId,

        blood_pressure_systolic: v.bp_sys ? parseInt(v.bp_sys) : null,
        blood_pressure_diastolic: v.bp_dia ? parseInt(v.bp_dia) : null,
        pulse_rate: v.pulse ? parseInt(v.pulse) : null,
        temperature: v.temperature ? parseFloat(v.temperature) : null,
        oxygen_saturation: v.spo2 ? parseInt(v.spo2) : null,
        respiratory_rate: v.respiratory_rate ? parseInt(v.respiratory_rate) : null,
        weight: v.weight ? parseFloat(v.weight) : null,
        height: v.height ? parseFloat(v.height) : null,
        bmi: v.bmi ? parseFloat(v.bmi) : null,
        notes: v.notes || null,
      } as any);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['vitals-status'] });
      queryClient.invalidateQueries({ queryKey: ['patient-vitals', patientId] });
      toast.success('Vitals captured');
      (props as any).onSaved?.();
      onOpenChange(false);
    } catch (e: any) {
      console.error('Save vitals failed', e);
      toast.error(e?.message || 'Failed to save vitals');
    } finally {
      setSaving(false);
    }
  };



  const handleSkipVitals = async () => {
    setSaving(true);
    try {
      if (mode === 'case_sheet') {
        props.onSaveToCaseSheet({
          notes: 'Vitals omitted / skipped for this session',
          omitted: 'true',
        });
        toast.info('Vitals marked as omitted');
        onOpenChange(false);
        return;
      }

      if (clinicId && patientId) {
        const { tokenId: resolvedTokenId, sessionId: resolvedSessionId } = await resolveVitalsContext({
          patientId,
          clinicId,
          appointmentId: (props as any).appointmentId,
        });

        const { error } = await supabase.from('patient_vitals').insert({
          clinic_id: clinicId,
          patient_id: patientId,
          recorded_by: recordedBy,
          token_id: resolvedTokenId,
          appointment_id: (props as any).appointmentId,
          session_id: resolvedSessionId,
          notes: 'Vitals omitted / skipped for this session',
        } as any);
        if (error) throw error;
      } else {
        throw new Error('Select a clinic before recording vitals');
      }
      toast.info('Vitals marked as omitted');
      queryClient.invalidateQueries({ queryKey: ['vitals-status'] });
      (props as any).onSaved?.();
      onOpenChange(false);
    } catch (e: any) {
      console.error('Skip vitals failed', e);
      toast.error(e?.message || 'Failed to skip vitals');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent elevated className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-scoring-poor" />
            Capture Vitals
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <Field label="BP systolic" unit="mmHg" placeholder="120"
                 inputRef={(el) => { fieldRefs.current['bp_sys'] = el; }}
                 onKeyDown={handleEnterNext('bp_dia')}
                 value={v.bp_sys} onChange={(x) => update({ bp_sys: x })} />
          <Field label="BP diastolic" unit="mmHg" placeholder="80"
                 inputRef={(el) => { fieldRefs.current['bp_dia'] = el; }}
                 onKeyDown={handleEnterNext('pulse')}
                 value={v.bp_dia} onChange={(x) => update({ bp_dia: x })} />
          <Field label="Pulse" unit="bpm" placeholder="72"
                 inputRef={(el) => { fieldRefs.current['pulse'] = el; }}
                 onKeyDown={handleEnterNext('spo2')}
                 value={v.pulse} onChange={(x) => update({ pulse: x })} />
          <Field label="Temperature" unit="°F" placeholder="98.6"
                 inputRef={(el) => { fieldRefs.current['temperature'] = el; }}
                 onKeyDown={handleEnterNext('respiratory_rate')}
                 value={v.temperature} onChange={(x) => update({ temperature: x })} />
          <Field label="SpO₂" unit="%" placeholder="98"
                 inputRef={(el) => { fieldRefs.current['spo2'] = el; }}
                 onKeyDown={handleEnterNext('temperature')}
                 value={v.spo2} onChange={(x) => update({ spo2: x })} />
          <Field label="Resp rate" unit="/min" placeholder="16"
                 inputRef={(el) => { fieldRefs.current['respiratory_rate'] = el; }}
                 onKeyDown={handleEnterNext('weight')}
                 value={v.respiratory_rate} onChange={(x) => update({ respiratory_rate: x })} />
          <Field label="Weight" unit="kg" placeholder="65"
                 inputRef={(el) => { fieldRefs.current['weight'] = el; }}
                 onKeyDown={handleEnterNext('height')}
                 value={v.weight} onChange={(x) => update({ weight: x })} />
          <Field label="Height" unit="cm" placeholder="170"
                 inputRef={(el) => { fieldRefs.current['height'] = el; }}
                 onKeyDown={handleEnterNext('notes')}
                 value={v.height} onChange={(x) => update({ height: x })} />
          <Field label="BMI" placeholder="auto" readOnly
                 value={v.bmi} onChange={(x) => update({ bmi: x })} />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Notes</Label>
          <Input 
            ref={(el) => { fieldRefs.current['notes'] = el; }}
            value={v.notes || ''} 
            onChange={(e) => update({ notes: e.target.value })} 
            onKeyDown={handleEnterNext()} 
            placeholder="Optional observations (Press Enter to save)" 
          />
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between w-full">
          <Button 
            type="button" 
            variant="ghost" 
            size="sm" 
            onClick={handleSkipVitals} 
            disabled={saving} 
            className="text-muted-foreground hover:text-foreground text-xs"
          >
            Skip Vitals
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <HeartPulse className="h-4 w-4 mr-1" />}
              Save Vitals
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default QuickVitalsDialog;
