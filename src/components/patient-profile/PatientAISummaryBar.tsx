import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
// Note: comprehensive_facial_analysis uses image_quality_score, not overall_health_score
// analysis_results has overall_health_score
import { Brain, AlertTriangle, TrendingUp, Activity, Phone, MessageSquare, Mail, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PatientAISummaryDialog } from './PatientAISummaryDialog';

interface PatientAISummaryBarProps {
  patientId: string;
  appointmentId?: string | null;
  clinicId?: string;
}

export const PatientAISummaryBar: React.FC<PatientAISummaryBarProps> = ({ patientId, appointmentId, clinicId }) => {
  const [summaryOpen, setSummaryOpen] = React.useState(false);
  // Fetch latest scan scores
  const { data: latestScans } = useQuery({
    queryKey: ['patient-ai-summary', patientId],
    queryFn: async () => {
      const [facialRes, hairRes] = await Promise.all([
        supabase
          .from('analysis_results')
          .select('overall_health_score, created_at')
          .eq('patient_id', patientId)
          .eq('analysis_type', 'facial')
          .order('created_at', { ascending: false })
          .limit(2),
        supabase
          .from('analysis_results')
          .select('overall_health_score, created_at')
          .eq('patient_id', patientId)
          .eq('analysis_type', 'hair')
          .order('created_at', { ascending: false })
          .limit(2),
      ]);
      return {
        facial: facialRes.data || [],
        hair: hairRes.data || [],
      };
    },
    enabled: !!patientId,
  });

  // Fetch profile for risk flags
  const { data: profile } = useQuery({
    queryKey: ['patient-risk-flags', patientId],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('allergies, medical_conditions, full_name, phone')
        .eq('id', patientId)
        .single();
      return data;
    },
    enabled: !!patientId,
  });

  // No-show count
  const { data: noShowCount } = useQuery({
    queryKey: ['patient-no-shows', patientId],
    queryFn: async () => {
      const { count } = await supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', patientId)
        .eq('status', 'no_show');
      return count || 0;
    },
    enabled: !!patientId,
  });

  // Current appointment status
  const { data: currentAppt } = useQuery({
    queryKey: ['patient-current-appt', appointmentId],
    queryFn: async () => {
      if (!appointmentId) return null;
      const { data } = await supabase
        .from('appointments')
        .select('status, doctor_id, profiles!appointments_doctor_id_fkey(full_name)')
        .eq('id', appointmentId)
        .single();
      return data;
    },
    enabled: !!appointmentId,
  });

  const facialScore = latestScans?.facial?.[0]?.overall_health_score;
  const prevFacialScore = latestScans?.facial?.[1]?.overall_health_score;
  const hairScore = latestScans?.hair?.[0]?.overall_health_score;
  const facialDelta = facialScore && prevFacialScore ? facialScore - prevFacialScore : null;

  const riskFlags: string[] = [];
  if (profile?.allergies?.length) riskFlags.push(`${profile.allergies.length} allergies`);
  if (profile?.medical_conditions?.length) riskFlags.push(`${profile.medical_conditions.length} conditions`);
  if (noShowCount && noShowCount > 2) riskFlags.push(`${noShowCount} no-shows`);

  const statusMap: Record<string, { label: string; color: string }> = {
    booked: { label: 'Booked', color: 'bg-amber-100 text-amber-800' },
    checked_in: { label: 'Checked In', color: 'bg-yellow-100 text-yellow-800' },
    in_progress: { label: 'In Consultation', color: 'bg-blue-100 text-blue-800' },
    completed: { label: 'Completed', color: 'bg-green-100 text-green-800' },
  };

  const apptStatus = currentAppt?.status ? statusMap[currentAppt.status] : null;

  return (
    <div className="bg-gradient-to-r from-primary/5 via-background to-primary/5 border-b px-4 py-2.5 flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-1.5 text-primary">
        <Brain className="h-4 w-4" />
        <span className="text-xs font-semibold uppercase tracking-wide">AI Summary</span>
      </div>

      {/* Scan Scores */}
      <div className="flex items-center gap-3 text-sm">
        {facialScore != null && (
          <div className="flex items-center gap-1">
            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Skin:</span>
            <span className="font-semibold">{facialScore}%</span>
            {facialDelta != null && (
              <span className={facialDelta >= 0 ? 'text-green-600 text-xs' : 'text-red-600 text-xs'}>
                {facialDelta >= 0 ? '+' : ''}{facialDelta}%
              </span>
            )}
          </div>
        )}
        {hairScore != null && (
          <div className="flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Hair:</span>
            <span className="font-semibold">{hairScore}%</span>
          </div>
        )}
      </div>

      {/* Risk Flags */}
      {riskFlags.length > 0 && (
        <div className="flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          {riskFlags.map((flag) => (
            <Badge key={flag} variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
              {flag}
            </Badge>
          ))}
        </div>
      )}

      {/* Current Appointment Status */}
      {apptStatus && (
        <Badge className={`text-[10px] ${apptStatus.color} border-0`}>
          {apptStatus.label}
        </Badge>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Quick Actions */}
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" className="h-7 gap-1 text-primary" onClick={() => setSummaryOpen(true)}>
          <Sparkles className="h-3.5 w-3.5" />
          <span className="text-xs font-medium">AI Summary</span>
        </Button>
        {profile?.phone && (
          <>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => window.open(`tel:${profile.phone}`)}>
              <Phone className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => window.open(`https://wa.me/${profile.phone?.replace(/\D/g, '')}`)}>
              <MessageSquare className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
        <Button aria-label="Email" variant="ghost" size="icon" className="h-7 w-7">
          <Mail className="h-3.5 w-3.5" />
        </Button>
      </div>

      <PatientAISummaryDialog
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        patientId={patientId}
        clinicId={clinicId}
        patientProfile={profile}
      />
    </div>
  );
};
