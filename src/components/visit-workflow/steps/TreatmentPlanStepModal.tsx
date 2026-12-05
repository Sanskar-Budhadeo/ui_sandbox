import React, { useEffect, useState } from 'react';
import { Sparkles, Loader2, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { TreatmentPlanBuilder, type GeneratedTreatmentDraft } from '@/doctor/components/treatment-plans/TreatmentPlanBuilder';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useTreatmentRecommendations } from '@/hooks/useTreatmentRecommendations';
import { fetchClinicDoctorId, fetchLatestPatientAnalysis, resolveWorkflowDoctorId } from '@/lib/visitWorkflowClinicalContext';
import { toast } from 'sonner';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

const TreatmentPlanStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, onCompleted,
}) => {
  const { doctorProfile } = useDoctorAuth();
  const { generateTreatmentRecommendations, isGenerating } = useTreatmentRecommendations();
  const [patientName, setPatientName] = useState('');
  const [clinicId, setClinicId] = useState<string | undefined>(undefined);
  const [generatedTreatmentDraft, setGeneratedTreatmentDraft] = useState<GeneratedTreatmentDraft | null>(null);

  useEffect(() => {
    if (!open || !patientId) return;
    let cancelled = false;
    (async () => {
      const [{ data }, { data: rel }] = await Promise.all([(supabase as any)
        .from('profiles')
        .select('full_name')
        .eq('id', patientId)
        .maybeSingle(),
        (supabase as any).from('clinic_patient_relationships').select('clinic_id').eq('patient_id', patientId).maybeSingle(),
      ]);
      if (!cancelled) {
        setPatientName((data as any)?.full_name ?? '');
        setClinicId((rel as any)?.clinic_id ?? doctorProfile?.clinic_id ?? undefined);
      }
    })();
    return () => { cancelled = true; };
  }, [open, patientId, doctorProfile?.clinic_id]);

  const handleAI = async (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();

    const doctorId = resolveWorkflowDoctorId(doctorProfile) || await fetchClinicDoctorId(clinicId);
    if (!doctorId) {
      toast.error('Select a doctor before generating the treatment plan');
      return;
    }
    const latest = await fetchLatestPatientAnalysis(patientId);

    if (!latest?.id) {
      toast.info('Run an AI Scan first to enable AI plan generation', {
        description: 'No analysis report found for this patient.',
      });
      return;
    }

    const result = await generateTreatmentRecommendations({
      reportId: latest.id,
      reportType: latest.reportType,
      patientId,
      doctorId,
      enhancedMode: true,
      analysisData: { diagnosis: latest.diagnosis, context: latest.context },
      doctorContext: doctorProfile ? {
        specialization: doctorProfile.specialization,
        years_of_experience: doctorProfile.years_of_experience,
        clinic_name: doctorProfile.clinic_name,
      } : undefined,
    });

    if (result?.success && result.treatmentPlan) {
      setGeneratedTreatmentDraft({ id: Date.now(), treatmentPlan: result.treatmentPlan });
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      onCompleted();
      onClose();
    }
  };

  const aiPanel = (
    <Button
      type="button"
      size="sm"
      onClick={handleAI}
      onPointerDown={(event) => event.stopPropagation()}
      disabled={isGenerating}
      className="h-8 gap-1.5"
    >
      {isGenerating ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Generating...
        </>
      ) : (
        <>
          <Sparkles className="h-3.5 w-3.5" />
          {generatedTreatmentDraft ? 'Regenerate AI' : 'Generate AI'}
        </>
      )}
    </Button>
  );

  return (
    <TreatmentPlanBuilder
      open={open}
      onOpenChange={handleOpenChange}
      patientId={patientId}
      patientName={patientName}
      onPlanCreated={onCompleted}
      inlineAction={aiPanel}
      generatedTreatmentDraft={generatedTreatmentDraft}
    />
  );
};

export default TreatmentPlanStepModal;
