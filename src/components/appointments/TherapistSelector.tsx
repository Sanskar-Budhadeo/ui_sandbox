import React, { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { User } from 'lucide-react';
import { therapistOptions } from '@/lib/booking/therapistOptions';
import { soleChoice } from '@/lib/booking/quickBookChoice';
import { QuickBookDoctorProbe } from './QuickBookDoctorProbe';

interface Person {
  id: string;
  full_name: string;
  kind: 'doctor' | 'therapist';
}

interface TherapistSelectorProps {
  value: string;
  onChange: (value: string) => void;
  branchId?: string;
  clinicId?: string;
  required?: boolean;
  label?: string;
  error?: string;
  /** Restrict the list: doctors only, therapists only, or both. */
  kind?: 'all' | 'doctor' | 'therapist';
  placeholder?: string;
  autoSelectOnly?: boolean;
  appointmentDate?: Date;
  startTime?: string;
  duration?: number;
}

export const TherapistSelector: React.FC<TherapistSelectorProps> = ({
  value,
  onChange,
  branchId,
  clinicId,
  required = true,
  label = 'Doctor',
  error,
  kind = 'all',
  placeholder,
  autoSelectOnly = false,
  appointmentDate,
  startTime,
  duration = 30,
}) => {
  const [doctors, setDoctors] = useState<Person[]>([]);
  const [therapists, setTherapists] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [fitsByDoctor, setFitsByDoctor] = useState<Record<string, boolean | null>>({});
  const selectionRef = React.useRef({ value, onChange });
  selectionRef.current = { value, onChange };
  useEffect(() => { setFitsByDoctor({}); }, [branchId, clinicId, appointmentDate?.getTime(), startTime, duration]);
  const canProbe = autoSelectOnly && kind === 'doctor' && !value && !!branchId && branchId !== 'all' && !!appointmentDate && !!startTime && !loading;
  const probeKey = `${clinicId}:${branchId}:${appointmentDate?.getTime()}:${startTime}:${duration}`;
  useEffect(() => {
    if (!canProbe || !doctors.length || doctors.some(doctor => fitsByDoctor[doctor.id] == null)) return;
    const only = soleChoice(doctors.filter(doctor => fitsByDoctor[doctor.id] === true));
    if (only && !selectionRef.current.value) selectionRef.current.onChange(only.id);
  }, [canProbe, doctors, fitsByDoctor]);

  useEffect(() => {
    let cancelled = false;
    const fetchPeople = async () => {
      setLoading(true);
      setDoctors([]);
      setTherapists([]);
      try {
        // ---------- Doctors ----------
        if (clinicId) {
          const { data: docData, error: doctorError } = await Promise.resolve(
            supabase.rpc('get_calendar_providers', {
              _clinic_id: clinicId,
              _branch_id: branchId && branchId !== 'all' ? branchId : null,
            })
          ).catch((err) => ({ data: null, error: err }));

          if (doctorError) {
            console.error('Error fetching doctors via RPC, falling back to profiles:', doctorError);
            const { data: links } = await supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId);
            const ids = (links || []).map(d => d.user_id).filter((id): id is string => !!id);
            const { data: fallbackDocs } = ids.length
              ? await supabase.from('profiles').select('id, full_name').in('id', ids)
              : { data: [] };
            if (!cancelled) setDoctors((fallbackDocs || []).map(d => ({ id: d.id, full_name: d.full_name || 'Unnamed', kind: 'doctor' as const })));
          } else {
            if (!cancelled) setDoctors((docData || []).map(d => ({ id: d.id, full_name: d.full_name || 'Unnamed', kind: 'doctor' as const })));
          }
        }

        // ---------- Therapists / Clinical Operators ----------
        if (clinicId && kind !== 'doctor') {
          const CLINICAL_ROLES = [
            'therapist',
            'aesthetician',
            'technician',
            'nurse',
            'cosmetologist',
            'skin_therapist',
            'laser_technician',
            'paramedic',
          ];

          const [{ data: staffData }, { data: branchData }, { data: rpcStaff }] = await Promise.all([
            Promise.resolve(
              supabase.from('staff_members').select('user_id, full_name, role')
                .eq('clinic_id', clinicId).in('role', CLINICAL_ROLES).eq('is_active', true)
            ).catch(() => ({ data: [] })),
            Promise.resolve(
              (supabase as any).from('branch_staff').select('user_id, full_name, staff_role, branch_id')
                .eq('clinic_id', clinicId).in('staff_role', CLINICAL_ROLES).eq('is_active', true)
            ).catch(() => ({ data: [] })),
            Promise.resolve(
              (supabase as any).rpc('get_calendar_branch_staff', {
                _clinic_id: clinicId,
                _branch_id: branchId && branchId !== 'all' ? branchId : null,
              })
            ).catch(() => ({ data: [] })),
          ]);

          let candidates = [...(staffData || []), ...((branchData as any[]) || []), ...((rpcStaff || []) as any[])];

          if (!cancelled) setTherapists(therapistOptions(candidates, branchId, kind === 'therapist'));
        } else {
          setTherapists([]);
        }
      } catch (err) {
        console.error('Error fetching therapists/doctors:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPeople();
    return () => { cancelled = true; };
  }, [branchId, clinicId, kind]);

  return (
    <div className="space-y-1.5">
      {canProbe && appointmentDate && branchId && startTime && doctors.map(doctor => (
        <QuickBookDoctorProbe key={`${probeKey}:${doctor.id}`} id={doctor.id} branchId={branchId}
          date={appointmentDate} time={startTime} duration={duration}
          onResult={(id, fits) => setFitsByDoctor(previous => previous[id] === fits ? previous : { ...previous, [id]: fits })} />
      ))}
      <Label className="text-xs font-medium text-muted-foreground">{label} {required && '*'}</Label>
      <Select value={value} onValueChange={onChange} disabled={loading}>
        <SelectTrigger className="h-10">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <SelectValue
              placeholder={
                loading
                  ? 'Loading...'
                  : placeholder ||
                    (kind === 'doctor'
                      ? 'Select doctor'
                      : kind === 'therapist'
                        ? 'Select therapist'
                        : 'Select doctor or therapist')
              }
            />
          </div>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Assign at execution (Fast Track)</SelectItem>
          {kind !== 'therapist' && doctors.length > 0 && (
            <SelectGroup>
              <SelectLabel>Doctors</SelectLabel>
              {doctors.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.full_name}
                </SelectItem>
              ))}
            </SelectGroup>
          )}
          {kind !== 'doctor' && therapists.length > 0 && (
            <SelectGroup>
              <SelectLabel>Therapists</SelectLabel>
              {therapists.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.full_name}
                </SelectItem>
              ))}
            </SelectGroup>
          )}
          {!loading &&
            (kind === 'doctor' ? doctors.length === 0
              : kind === 'therapist' ? therapists.length === 0
                : doctors.length === 0 && therapists.length === 0) && (
            <div className="px-2 py-3 text-xs text-muted-foreground">
              {kind === 'therapist' ? 'No therapists found' : kind === 'doctor' ? 'No doctors found' : 'No doctors or therapists found'}
            </div>
          )}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
