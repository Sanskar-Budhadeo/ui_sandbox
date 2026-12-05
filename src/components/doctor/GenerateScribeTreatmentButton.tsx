import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useVoiceScribe } from '@/doctor/hooks/useVoiceScribe';
import { EnhancedTreatmentPlanModal } from './EnhancedTreatmentPlanModal';
import { ScribeRecordingOverlay } from './ScribeRecordingOverlay';
import { Mic, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface GenerateScribeTreatmentButtonProps {
  reportId: string;
  reportType: 'facial' | 'hair' | 'skin';
  patientId: string;
  doctorId: string;
  sessionId?: string;
  className?: string;
}

export const GenerateScribeTreatmentButton: React.FC<GenerateScribeTreatmentButtonProps> = ({
  reportId,
  reportType,
  patientId,
  doctorId,
  sessionId,
  className
}) => {
  const [showOverlay, setShowOverlay] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [generatedSuggestion, setGeneratedSuggestion] = useState<any>(null);

  const {
    state,
    transcript,
    treatmentPlan,
    recordingDuration,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    retry,
    reset,
    isProcessing
  } = useVoiceScribe({
    reportType,
    onComplete: (plan, transcriptText) => {
      console.log('Scribe complete:', { plan, transcriptText });
      
      // Transform the plan to match the expected modal format
      const formattedPlan = {
        id: `scribe_${Date.now()}`,
        treatment_goals: plan.treatment_goals || [],
        medications: plan.medications || [],
        procedures: plan.procedures || [],
        cosmetic_procedures: plan.cosmetic_procedures || [],
        immediate_actions: plan.immediate_actions || [],
        counseling_points: plan.counseling_points || [],
        adjunctive_care: plan.adjunctive_care || [],
        follow_up_plan: plan.follow_up_plan || {},
        precautions: plan.precautions || [],
        source: 'voice_scribe',
        transcript: transcriptText
      };

      setGeneratedSuggestion(formattedPlan);
      toast.success('Treatment plan generated from voice recording');
    },
    onError: (err) => {
      console.error('Scribe error:', err);
      toast.error(err);
    }
  });

  const handleClick = async () => {
    setShowOverlay(true);
    await startRecording();
  };

  const handleStopRecording = async () => {
    await stopRecording();
  };

  const handleCancel = () => {
    cancelRecording();
    setShowOverlay(false);
  };

  const handleRetry = () => {
    retry();
  };

  const handleOverlayClose = () => {
    if (state === 'complete' && treatmentPlan) {
      setShowOverlay(false);
      setShowModal(true);
    } else {
      handleCancel();
    }
  };

  const handleModalClose = () => {
    setShowModal(false);
    setGeneratedSuggestion(null);
    reset();
  };

  return (
    <>
      <Button
        onClick={handleClick}
        disabled={isProcessing}
        className={className}
        variant="outline"
      >
        {isProcessing ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          <Mic className="w-4 h-4 mr-2" />
        )}
        {isProcessing ? 'Processing...' : 'Voice Scribe'}
      </Button>

      <ScribeRecordingOverlay
        isOpen={showOverlay}
        onClose={handleOverlayClose}
        state={state}
        recordingDuration={recordingDuration}
        transcript={transcript}
        error={error}
        onStopRecording={handleStopRecording}
        onCancel={handleCancel}
        onRetry={handleRetry}
      />

      {generatedSuggestion && (
        <EnhancedTreatmentPlanModal
          isOpen={showModal}
          onClose={handleModalClose}
          treatmentPlan={generatedSuggestion}
          planId={generatedSuggestion.id}
          patientId={patientId}
          doctorId={doctorId}
          sessionId={sessionId}
          analysisType={reportType}
          onPlanRefined={(refinedPlan) => {
            console.log('Plan refined:', refinedPlan);
            handleModalClose();
          }}
        />
      )}
    </>
  );
};
