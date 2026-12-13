import { doctorClinicId } from '@/lib/doctorClinic';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Calendar, TrendingUp, Eye, FileImage, Users, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { cn } from '@/lib/utils';

interface PatientWithSessions {
  id: string;
  name: string;
  initials: string;
  baseline_sessions: number;
  followup_sessions: number;
  paired_sessions: number; // baseline sessions that have follow-ups
  latest_session: string;
  analysis_types: string[];
  total_comparisons: number;
  last_comparison_date?: string;
}

export const PatientAnalysisCenter = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useDoctorAuth();
  const [patients, setPatients] = useState<PatientWithSessions[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      loadPatientsWithSessions();
    }
  }, [user?.id]);

  const loadPatientsWithSessions = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      const { data: relationships, error: relError } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient_id,
          profiles!clinic_patient_relationships_patient_id_fkey (
            full_name
          )
        `)
        .eq('clinic_id', await doctorClinicId(user.id))
        .eq('relationship_status', 'active');

      if (relError) throw relError;

      const patientsWithSessions = await Promise.all(
        relationships?.map(async (rel) => {
          const patientId = rel.patient_id;
          const patientName = rel.profiles?.full_name || 'Patient';
          const patientInitials =
            patientName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase() || 'P';

          const { data: sessions, error: sessionError } = await supabase
            .from('patient_scan_sessions')
            .select('id, session_type, created_at, baseline_session_id')
            .eq('patient_id', patientId)
            .eq('doctor_id', user.id);

          if (sessionError) {
            console.error('Error fetching sessions:', sessionError);
            return null;
          }

          const { data: comparisons, error: compError } = await supabase
            .from('ai_analysis_comparisons')
            .select('created_at, analysis_type')
            .eq('patient_id', patientId)
            .eq('doctor_id', user.id);

          if (compError) {
            console.error('Error fetching comparisons:', compError);
          }

          const baselineSessions = sessions?.filter((s) => s.session_type === 'baseline') || [];
          const followupSessions = sessions?.filter((s) => s.session_type === 'follow_up') || [];
          const pairedSessions = baselineSessions.filter((baseline) =>
            followupSessions.some((followup) => followup.baseline_session_id === baseline.id)
          );

          const analysisTypes = ['facial', 'hair', 'skin'];
          const latestSession = sessions?.sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )[0];
          const latestComparison = comparisons?.sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )[0];

          return {
            id: patientId,
            name: patientName,
            initials: patientInitials,
            baseline_sessions: baselineSessions.length,
            followup_sessions: followupSessions.length,
            paired_sessions: pairedSessions.length,
            latest_session: latestSession?.created_at || '',
            analysis_types: analysisTypes,
            total_comparisons: comparisons?.length || 0,
            last_comparison_date: latestComparison?.created_at,
          };
        }) || []
      );

      setPatients(patientsWithSessions.filter(Boolean) as PatientWithSessions[]);
    } catch (error) {
      console.error('Error loading patients:', error);
      toast({
        title: 'Error',
        description: 'Failed to load patient analysis data.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const displayedPatients = patients;

  const totalPaired = patients.reduce((acc, p) => acc + p.paired_sessions, 0);
  const totalComparisons = patients.reduce((acc, p) => acc + p.total_comparisons, 0);

  const getAnalysisTypeBadge = (type: string) => {
    switch (type) {
      case 'facial':
        return { label: 'Facial', dot: 'bg-rose-400', cls: 'bg-rose-50/70 text-rose-800 border-rose-200/60' };
      case 'hair':
        return { label: 'Hair', dot: 'bg-amber-400', cls: 'bg-amber-50/70 text-amber-800 border-amber-200/60' };
      case 'skin':
        return { label: 'Skin', dot: 'bg-[#2D6A4F]', cls: 'bg-[#EEF5F1] text-[#1B4332] border-[#1B4332]/15' };
      default:
        return { label: type, dot: 'bg-slate-400', cls: 'bg-muted text-muted-foreground border-border' };
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-3 md:p-4 lg:p-6 min-h-[calc(100vh-4rem)]">
        <div className="animate-pulse space-y-3 max-w-6xl mx-auto">
          <div className="h-16 bg-neutral-100 rounded-xl" />
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 bg-white border border-neutral-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-3 md:p-4 lg:p-6 min-h-[calc(100vh-4rem)]">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Polished Workspace Header */}
        <div className="rounded-2xl border border-neutral-200 dark:border-border bg-white dark:bg-card px-5 py-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-[#FAF8F4] border border-neutral-200/80 text-neutral-900 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-neutral-950 dark:text-foreground leading-tight">
                  Analysis Center
                </h1>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-muted-foreground mt-0.5">
                  Compare baseline and follow-up sessions for comprehensive patient analysis
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-muted/40 border border-neutral-200 dark:border-border text-xs font-medium text-neutral-600 tabular-nums">
              <span>{totalPaired} Paired</span>
              <span className="text-neutral-300">·</span>
              <span>{totalComparisons} Comparisons</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-semibold tabular-nums">
              <Users className="w-3.5 h-3.5" />
              <span>{patients.length} Patients</span>
            </div>
          </div>
        </div>

        {/* Patient Workspace List */}
        {displayedPatients.length > 0 && (
          <div className="space-y-2.5">
            {displayedPatients.map((patient) => {
              const totalSessions = patient.baseline_sessions + patient.followup_sessions;
              const canAnalyze = patient.paired_sessions > 0;
              const hasImages = totalSessions > 0;
              const isSelected = selectedId === patient.id;

              return (
                <div
                  key={patient.id}
                  onClick={() => setSelectedId(isSelected ? null : patient.id)}
                  className={cn(
                    'rounded-xl border bg-white dark:bg-card px-4 py-3.5 sm:px-5 transition-all duration-150 cursor-pointer',
                    'flex flex-col lg:flex-row lg:items-center justify-between gap-3.5',
                    isSelected
                      ? 'border-neutral-950 ring-1 ring-neutral-950/15 bg-neutral-50 dark:bg-primary/5 shadow-sm'
                      : 'border-neutral-200 dark:border-border shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-neutral-400 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)]'
                  )}
                >
                  {/* 1. Identity Section */}
                  <div className="flex items-center gap-3 min-w-0 lg:w-[245px] shrink-0">
                    <Avatar className="h-10 w-10 shrink-0 ring-1 ring-[#1B4332]/15">
                      <AvatarFallback className="bg-[#E8F0EC] text-[#1B4332] text-xs font-bold">
                        {patient.initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] text-[#142019] dark:text-foreground truncate leading-snug">
                        {patient.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5F6962] dark:text-muted-foreground mt-0.5 tabular-nums whitespace-nowrap">
                        <span>
                          {totalSessions} {totalSessions === 1 ? 'session' : 'sessions'}
                        </span>
                        <span className="text-[#C7C1B5]">·</span>
                        <span className="inline-flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 text-[#2D6A4F] shrink-0" />
                          {patient.total_comparisons} comparisons
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Grouped Session Metrics Capsule */}
                  <div className="grid grid-cols-3 divide-x divide-neutral-200 dark:divide-border rounded-lg border border-neutral-200 dark:border-border bg-neutral-50/60 dark:bg-muted/30 py-1.5 lg:w-[235px] shrink-0">
                    <div className="px-2 text-center">
                      <div className="text-sm font-bold text-[#142019] dark:text-foreground tabular-nums leading-tight">
                        {patient.baseline_sessions}
                      </div>
                      <div className="text-[10px] font-medium text-[#6B726D] mt-0.5 whitespace-nowrap">Baseline</div>
                    </div>
                    <div className="px-2 text-center">
                      <div className="text-sm font-bold text-[#142019] dark:text-foreground tabular-nums leading-tight">
                        {patient.followup_sessions}
                      </div>
                      <div className="text-[10px] font-medium text-[#6B726D] mt-0.5 whitespace-nowrap">Follow-up</div>
                    </div>
                    <div className="px-2 text-center">
                      <div
                        className={cn(
                          'text-sm font-bold tabular-nums leading-tight',
                          patient.paired_sessions > 0 ? 'text-[#1B4332] dark:text-primary' : 'text-[#7A847D]'
                        )}
                      >
                        {patient.paired_sessions}
                      </div>
                      <div className="text-[10px] font-medium text-[#6B726D] mt-0.5 whitespace-nowrap">Paired</div>
                    </div>
                  </div>

                  {/* 3. Subtle Analysis-Type Chips + Date/Status */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-start gap-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {patient.analysis_types.map((type) => {
                        const t = getAnalysisTypeBadge(type);
                        return (
                          <span
                            key={type}
                            className={cn(
                              'inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md border',
                              t.cls
                            )}
                          >
                            <span className={cn('w-1.5 h-1.5 rounded-full', t.dot)} />
                            {t.label}
                          </span>
                        );
                      })}
                    </div>

                    {patient.last_comparison_date && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#6B726D] ml-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(patient.last_comparison_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* 4. Aligned Action Area */}
                  <div
                    className="flex items-center justify-between lg:justify-end gap-2 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-[#F0ECE2] shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!canAnalyze && (
                      <span className="text-[11px] text-[#7A847D] lg:text-right mr-1">
                        Needs paired session
                      </span>
                    )}
                    <div className="flex items-center gap-1.5 ml-auto lg:ml-0">
                      <Button
                        size="sm"
                        variant={canAnalyze ? 'default' : 'outline'}
                        className={cn(
                          'h-8 px-3.5 rounded-lg text-xs font-semibold transition-all duration-150',
                          canAnalyze
                            ? 'bg-neutral-950 hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 text-white shadow-sm'
                            : 'border-neutral-300 bg-white text-neutral-500 disabled:opacity-75'
                        )}
                        onClick={() => navigate(`/doctor/analysis/${patient.id}`)}
                        disabled={!canAnalyze}
                        title={
                          canAnalyze
                            ? 'Open baseline vs follow-up comparison'
                            : 'Analyze requires at least 1 paired baseline and follow-up session'
                        }
                      >
                        <Eye className="w-3.5 h-3.5 mr-1.5" />
                        Analyze
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className={cn(
                          'h-8 w-8 rounded-lg border-neutral-300 bg-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 shrink-0',
                          !hasImages && 'text-neutral-400 bg-white disabled:opacity-70 hover:bg-white hover:text-neutral-400 hover:border-neutral-300'
                        )}
                        onClick={() => navigate(`/doctor/analysis/${patient.id}/timeline`)}
                        disabled={!hasImages}
                        aria-label={`View ${patient.name} session images`}
                        title={hasImages ? 'View session images timeline' : 'No session images recorded yet'}
                      >
                        <FileImage className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {displayedPatients.length === 0 && !loading && (
          <Card className="border-[#E2DDD2] bg-[#FDFCF9]">
            <CardContent className="text-center py-12">
              <FileImage className="w-10 h-10 text-[#858D87] mx-auto mb-3" />
              <h3 className="text-base font-semibold text-[#142019] mb-1">No Analysis Data Available</h3>
              <p className="text-xs text-[#5F6962] mb-4">
                No patients with paired baseline and follow-up sessions found.
              </p>
              <Button variant="outline" size="sm" onClick={() => navigate('/doctor/sessions')}>
                View All Sessions
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
