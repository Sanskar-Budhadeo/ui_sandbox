import { fetchClinicPatientId } from '@/lib/patients/fetchClinicPatientId';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Share2, Stethoscope, AlertTriangle, Copy } from 'lucide-react';
import { format, differenceInYears } from 'date-fns';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import StartVisitDrawer from '@/components/visit-workflow/StartVisitDrawer';
import { formatLanguage } from '@/lib/patientLanguage';

interface Props {
  profile: any;
  patientId: string;
  appointmentId?: string | null;
}

const initialsOf = (name?: string | null) => {
  if (!name) return 'P';
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
};

export const PatientIdentityCard: React.FC<Props> = ({ profile, patientId, appointmentId }) => {
  const [startVisitOpen, setStartVisitOpen] = React.useState(false);
  const name = profile?.full_name || 'Unknown Patient';
  const dob = profile?.birth_date ? new Date(profile.birth_date) : null;
  const age = dob ? differenceInYears(new Date(), dob) : profile?.age || null;
  const allergies: string[] = Array.isArray(profile?.allergies) ? profile.allergies : [];
  const conditions: string[] = Array.isArray(profile?.medical_conditions) ? profile.medical_conditions : [];

  const { data: activeAppt } = useQuery({
    queryKey: ['patient-active-appt', patientId, appointmentId],
    enabled: !!patientId,
    queryFn: async () => {
      if (appointmentId) {
        const { data } = await supabase.from('appointments')
          .select('id, appointment_date, appointment_type, clinic_id, status')
          .eq('id', appointmentId).maybeSingle();
        return data;
      }
      const { data } = await supabase.from('appointments')
        .select('id, appointment_date, appointment_type, clinic_id, status')
        .eq('patient_id', patientId)
        .in('status', ['booked', 'checked_in', 'in_progress', 'pay_pending'])
        .order('appointment_date', { ascending: true })
        .limit(1).maybeSingle();
      return data;
    },
  });

  const handleShare = async () => {
    const url = `${window.location.origin}/patient/${patientId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Patient link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleStartVisit = () => setStartVisitOpen(true);

  // Clinic-specific human-readable patient ID (generated per clinic/branch rules).
  const { data: patientCode } = useQuery({
    queryKey: ['patient-clinic-code', patientId],
    enabled: !!patientId,
    queryFn: () => fetchClinicPatientId(patientId),
  });
  const displayedCode = patientCode || 'Not assigned';
  const copyUhid = async () => {
    try {
      await navigator.clipboard.writeText(displayedCode);
      toast.success('UHID copied');
    } catch {
      toast.error('Could not copy UHID');
    }
  };

  return (
    <Card className="border-border bg-card mx-4 mt-3">
      <div className="p-4 flex items-start gap-4 flex-wrap">
        {/* Avatar */}
        <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary to-category-cosmetic text-primary-foreground flex items-center justify-center text-xl font-bold shrink-0 shadow-sm">
          {initialsOf(name)}
        </div>

        {/* Identity */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-foreground truncate">{name}</h2>
            {profile?.gender && (
              <Badge variant="outline" className="text-[10px] capitalize">{profile.gender}</Badge>
            )}
            <Badge variant="outline" className="max-w-full gap-1 border-primary/30 bg-primary/10 text-primary">
              <span className="font-mono break-all">UHID: {displayedCode}</span>
              <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label="Copy UHID" title="Copy UHID" onClick={copyUhid}>
                <Copy className="h-3 w-3" />
              </Button>
            </Badge>
          </div>
          <div className="flex items-center gap-x-4 gap-y-1 mt-1 text-xs text-muted-foreground flex-wrap">
            {dob && (
              <span>
                <span className="font-medium text-foreground">DOB</span> · {format(dob, 'dd MMM yyyy')} ({age}y)
              </span>
            )}
            {!dob && age && <span><span className="font-medium text-foreground">Age</span> · {age}y</span>}
            {profile?.blood_group && (
              <span><span className="font-medium text-foreground">Blood</span> · {profile.blood_group}</span>
            )}
            {profile?.phone && <span>{profile.phone}</span>}
          </div>

          <div className="flex items-center gap-x-4 gap-y-1 mt-1 text-xs text-muted-foreground flex-wrap">
            {profile?.insurance_provider && (
              <span><span className="font-medium text-foreground">Insurance</span> · {profile.insurance_provider}</span>
            )}
            {(profile?.language_code || profile?.preferred_language) && (
              <span>
                <span className="font-medium text-foreground">Language</span> ·{' '}
                {profile?.language_code
                  ? formatLanguage(profile.language_code, true)
                  : profile.preferred_language}
              </span>
            )}
          </div>

          {/* Allergies + conditions */}
          {(allergies.length > 0 || conditions.length > 0) && (
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {allergies.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <AlertTriangle className="h-3.5 w-3.5 text-scoring-poor" />
                  {allergies.slice(0, 4).map((a, i) => (
                    <Badge key={i} className="text-[10px] bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20">
                      {a}
                    </Badge>
                  ))}
                  {allergies.length > 4 && (
                    <span className="text-[10px] text-muted-foreground">+{allergies.length - 4}</span>
                  )}
                </div>
              )}
              {conditions.slice(0, 3).map((c, i) => (
                <Badge key={i} variant="outline" className="text-[10px]">
                  {c}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleShare} className="gap-1.5">
            <Share2 className="h-3.5 w-3.5" /> Share
          </Button>
          <Button size="sm" onClick={handleStartVisit} className="gap-1.5">
            <Stethoscope className="h-3.5 w-3.5" /> Start Visit
          </Button>
        </div>
      </div>
      <StartVisitDrawer
        open={startVisitOpen}
        onOpenChange={setStartVisitOpen}
        patientId={patientId}
        appointmentId={activeAppt?.id || appointmentId || null}
        appointmentDate={activeAppt?.appointment_date || null}
        appointmentType={activeAppt?.appointment_type || null}
        procedureName={activeAppt?.appointment_type || null}
        clinicId={activeAppt?.clinic_id || null}
        patientName={name}
      />
    </Card>
  );
};
