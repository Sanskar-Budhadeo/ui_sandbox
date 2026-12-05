import { EditPatientNameButton } from './EditPatientNameButton';
import { fetchClinicPatientId } from '@/lib/patients/fetchClinicPatientId';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertTriangle, Stethoscope, MoreVertical, Phone, MessageSquare,
  Mail, Share2, Sparkles, TrendingUp, Activity, ArrowUp, ArrowDown,
} from 'lucide-react';
import { format, differenceInYears } from 'date-fns';
import { toast } from 'sonner';
import { PatientAISummaryDialog } from './PatientAISummaryDialog';
import { PreviousDuesChip } from '@/components/billing/PreviousDuesChip';
import StartVisitDrawer from '@/components/visit-workflow/StartVisitDrawer';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
import { useWhatsAppVoip } from '@/contexts/WhatsAppVoipContext';
import { isDevEnvironment } from '@/lib/env/supabaseEnvironment';
import { useClinic } from '@/hooks/useClinic';

interface Props {
  profile: any;
  patientId: string;
  appointmentId?: string | null;
}

const initialsOf = (name?: string | null) => {
  if (!name) return 'P';
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
};

export const PatientHeader: React.FC<Props> = ({ profile, patientId, appointmentId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  // Clinic patient ID generated from the clinic's numbering rule (KAN-81).
  const { data: patientCode } = useQuery({
    queryKey: ['patient-clinic-code', patientId, clinicId],
    enabled: !!patientId && !!clinicId,
    queryFn: () => fetchClinicPatientId(patientId, clinicId),
  });
  const navigate = useNavigate();
  const [aiOpen, setAiOpen] = React.useState(false);
  const [startVisitOpen, setStartVisitOpen] = React.useState(false);

  // Fetch the active appointment context for workflow resolution
  const { data: activeAppt } = useQuery({
    queryKey: ['patient-active-appt', patientId, appointmentId, clinicId],
    enabled: !!patientId && !!clinicId,
    queryFn: async () => {
      if (appointmentId) {
        const { data } = await supabase
          .from('appointments')
          .select('id, appointment_date, appointment_type, clinic_id, status')
          .eq('id', appointmentId)
          .eq('patient_id', patientId)
          .eq('clinic_id', clinicId || '')
          .maybeSingle();
        return data;
      }
      const { data } = await supabase
        .from('appointments')
        .select('id, appointment_date, appointment_type, clinic_id, status')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId || '')
        .in('status', ['booked', 'checked_in', 'in_progress', 'pay_pending'])
        .order('appointment_date', { ascending: true })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const name = profile?.full_name || 'Unknown Patient';
  const dob = profile?.birth_date ? new Date(profile.birth_date) : null;
  const age = dob ? differenceInYears(new Date(), dob) : profile?.age || null;
  const allergies: string[] = Array.isArray(profile?.allergies) ? profile.allergies : [];
  const conditions: string[] = Array.isArray(profile?.medical_conditions) ? profile.medical_conditions : [];
  const phone = profile?.phone;
  const contactEmail = patientContactEmail(profile?.email);
  const { dial, callsEnabled } = useWhatsAppVoip();

  // AI scores (clinic-scoped via doctor_id when possible)
  const { data: latestScans } = useQuery({
    queryKey: ['patient-ai-scores', patientId],
    queryFn: async () => {
      const [facialRes, hairRes] = await Promise.all([
        supabase
          .from('analysis_results')
          .select('overall_health_score, created_at')
          .eq('patient_id', patientId)
          .eq('analysis_type', 'facial')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(2),
        supabase
          .from('analysis_results')
          .select('overall_health_score, created_at')
          .eq('patient_id', patientId)
          .eq('analysis_type', 'hair')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(2),
      ]);
      return { facial: facialRes.data || [], hair: hairRes.data || [] };
    },
    enabled: !!patientId,
  });

  const facialScore = latestScans?.facial?.[0]?.overall_health_score;
  const prevFacialScore = latestScans?.facial?.[1]?.overall_health_score;
  const facialDelta = facialScore != null && prevFacialScore != null ? facialScore - prevFacialScore : null;
  const hairScore = latestScans?.hair?.[0]?.overall_health_score;
  const prevHairScore = latestScans?.hair?.[1]?.overall_health_score;
  const hairDelta = hairScore != null && prevHairScore != null ? hairScore - prevHairScore : null;

  const scoreClass = (s: number) =>
    s >= 85 ? 'text-scoring-excellent' :
    s >= 70 ? 'text-scoring-good' :
    s >= 50 ? 'text-scoring-average' :
    s >= 30 ? 'text-scoring-poor' : 'text-scoring-critical';

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/patient/${patientId}`);
      toast.success('Patient link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleStartVisit = () => {
    setStartVisitOpen(true);
  };

  const tel = () => phone && window.open(`tel:${phone}`);
  const sms = () => phone && window.open(`https://wa.me/${phone.replace(/\D/g, '')}`);
  const email = () => contactEmail && window.open(`mailto:${contactEmail}`);

  return (
    <>
      <div className="bg-card border-b shrink-0">
        <div className="px-4 py-2.5 flex items-center gap-3 flex-wrap">
          {/* Back */}
          <button
            type="button"
            onClick={() => navigate(-1)}
            title="Back"
            aria-label="Back"
            className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          {/* Avatar */}
          <span className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-category-cosmetic text-primary-foreground flex items-center justify-center text-sm font-bold shadow-sm shrink-0">
            {initialsOf(name)}
          </span>

          {/* Identity block */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-foreground truncate">{name}</h2>
              <EditPatientNameButton patientId={patientId} currentName={profile?.full_name || ""} />
              {profile?.gender && (
                <Badge variant="outline" className="text-[10px] capitalize h-4 px-1.5">
                  {profile.gender}
                </Badge>
              )}
              {age != null && (
                <span className="text-xs text-muted-foreground">{age}y</span>
              )}
            </div>
            <div className="flex items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground flex-wrap mt-0.5">
              <Badge variant="outline" className="text-xs font-mono font-semibold text-primary border-primary/30 bg-primary/10 max-w-full break-all whitespace-normal">
                UHID: {patientCode || 'Not assigned'}
              </Badge>
              {dob && <span>DOB {format(dob, 'dd MMM yyyy')}</span>}
              {phone && (
                <span className="inline-flex items-center gap-1">
                  <span>{phone}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isDevEnvironment) {
                        toast.info('WhatsApp calling will be available soon');
                        return;
                      }
                      dial(phone, profile?.full_name);
                    }}
                    className="text-emerald-600 hover:text-emerald-700 p-0.5 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 inline-flex items-center"
                    title={isDevEnvironment ? "Call on WhatsApp" : "WhatsApp calling will be available soon"}
                    aria-label="Call on WhatsApp"
                  >
                    <Phone className="h-3 w-3" />
                  </button>
                </span>
              )}
              {profile?.blood_group && <span>Blood {profile.blood_group}</span>}
              {profile?.insurance_provider && <span>Ins · {profile.insurance_provider}</span>}
              {profile?.preferred_language && <span>Lang · {profile.preferred_language}</span>}
            </div>
          </div>

          {/* AI score pills + Previous Dues */}
          <div className="flex items-center gap-2 shrink-0">
            <PreviousDuesChip patientId={patientId} compact />
            {facialScore != null && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-muted/60 text-xs">
                <Activity className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">Skin</span>
                <span className={`font-semibold ${scoreClass(facialScore)}`}>{facialScore}</span>
                {facialDelta != null && facialDelta !== 0 && (
                  facialDelta > 0
                    ? <ArrowUp className="h-3 w-3 text-scoring-excellent" />
                    : <ArrowDown className="h-3 w-3 text-scoring-poor" />
                )}
              </div>
            )}
            {hairScore != null && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-muted/60 text-xs">
                <TrendingUp className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">Hair</span>
                <span className={`font-semibold ${scoreClass(hairScore)}`}>{hairScore}</span>
                {hairDelta != null && hairDelta !== 0 && (
                  hairDelta > 0
                    ? <ArrowUp className="h-3 w-3 text-scoring-excellent" />
                    : <ArrowDown className="h-3 w-3 text-scoring-poor" />
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Button size="sm" onClick={handleStartVisit} className="gap-1.5 h-8">
              <Stethoscope className="h-3.5 w-3.5" /> Start Visit
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-8 w-8" aria-label="More actions">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 bg-popover">
                <DropdownMenuItem onClick={() => setAiOpen(true)}>
                  <Sparkles className="h-4 w-4 mr-2 text-category-cosmetic" /> AI Summary
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    if (!isDevEnvironment) {
                      toast.info('WhatsApp calling will be available soon');
                      return;
                    }
                    if (phone) dial(phone, profile?.full_name);
                  }}
                  disabled={!phone}
                  className="text-emerald-600 focus:text-emerald-700 font-medium"
                >
                  <Phone className="h-4 w-4 mr-2" /> WhatsApp Call {isDevEnvironment ? '' : '(Coming Soon)'}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={tel} disabled={!phone}>
                  <Phone className="h-4 w-4 mr-2" /> Call Phone
                </DropdownMenuItem>
                <DropdownMenuItem onClick={sms} disabled={!phone}>
                  <MessageSquare className="h-4 w-4 mr-2" /> WhatsApp
                </DropdownMenuItem>
                <DropdownMenuItem onClick={email} disabled={!contactEmail}>
                  <Mail className="h-4 w-4 mr-2" /> Email
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleShare}>
                  <Share2 className="h-4 w-4 mr-2" /> Share Link
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Chips row */}
        {(allergies.length > 0 || conditions.length > 0) && (
          <div className="px-4 pb-2 flex items-center gap-2 flex-wrap">
            {allergies.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <AlertTriangle className="h-3.5 w-3.5 text-scoring-poor" />
                {allergies.slice(0, 5).map((a, i) => (
                  <Badge key={i} className="text-[10px] h-5 bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20">
                    {a}
                  </Badge>
                ))}
                {allergies.length > 5 && (
                  <span className="text-[10px] text-muted-foreground">+{allergies.length - 5}</span>
                )}
              </div>
            )}
            {conditions.slice(0, 4).map((c, i) => (
              <Badge key={i} variant="outline" className="text-[10px] h-5">
                {c}
              </Badge>
            ))}
            {conditions.length > 4 && (
              <span className="text-[10px] text-muted-foreground">+{conditions.length - 4}</span>
            )}
          </div>
        )}
      </div>

      <PatientAISummaryDialog open={aiOpen} onOpenChange={setAiOpen} patientId={patientId} clinicId={clinicId} patientProfile={profile} />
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
    </>
  );
};
