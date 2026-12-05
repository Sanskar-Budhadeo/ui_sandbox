import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useTreatmentRecommendations } from '@/hooks/useTreatmentRecommendations';
import { EnhancedTreatmentPlanModal } from './EnhancedTreatmentPlanModal';
import { GenerateScribeTreatmentButton } from './GenerateScribeTreatmentButton';
import { Brain, Loader2, Eye } from 'lucide-react';

interface GenerateTreatmentButtonProps {
  reportId: string;
  reportType: 'facial' | 'hair' | 'skin';
  patientId: string;
  doctorId: string;
  sessionId?: string;
  className?: string;
}

export const GenerateTreatmentButton: React.FC<GenerateTreatmentButtonProps> = ({
  reportId,
  reportType,
  patientId,
  doctorId,
  sessionId,
  className
}) => {
  const { 
    generateTreatmentRecommendations, 
    isGenerating, 
    generatedSuggestion,
    existingTreatmentPlan,
    checkExistingTreatmentPlan
  } = useTreatmentRecommendations();
  const [showModal, setShowModal] = useState(false);
  const [hasChecked, setHasChecked] = useState(false);

  // Check for existing treatment plan on mount
  useEffect(() => {
    const checkPlan = async () => {
      if (patientId && sessionId && !hasChecked) {
        await checkExistingTreatmentPlan(patientId, sessionId);
        setHasChecked(true);
      }
    };
    checkPlan();
  }, [patientId, sessionId, hasChecked, checkExistingTreatmentPlan]);

  const handleGenerate = async () => {
    console.log('Generate button clicked!', { reportId, reportType, patientId, doctorId, sessionId });
    
    if (isGenerating || !reportId) {
      console.log('Cannot generate - either in progress or missing reportId:', { isGenerating, reportId });
      return;
    }
    
    try {
      const result = await generateTreatmentRecommendations({
        reportId,
        reportType,
        patientId,
        doctorId,
        sessionId
      });
      
      if (result?.success) {
        console.log('Treatment generated successfully');
        setShowModal(true);
      }
    } catch (error) {
      console.error('Error in handleGenerate:', error);
    }
  };

  const handleReviewTreatment = () => {
    setShowModal(true);
  };

  // Determine which treatment plan to display
  const treatmentToShow = existingTreatmentPlan || generatedSuggestion;
  const hasApprovedPlan = existingTreatmentPlan?.approval_status === 'approved';

  return (
    <>
      <div className="flex gap-2">
        {hasApprovedPlan ? (
          // Show Review Treatment button when approved plan exists
          <Button
            onClick={handleReviewTreatment}
            className={className}
            variant="outline"
          >
            <Eye className="w-4 h-4 mr-2" />
            Review Treatment
          </Button>
        ) : (
          // Show AI Treatment and Scribe buttons when no approved plan
          <>
            <Button
              onClick={handleGenerate}
              disabled={isGenerating}
              className={className}
              variant="outline"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Brain className="w-4 h-4 mr-2" />
              )}
              {isGenerating ? 'Generating...' : 'AI Treatment'}
            </Button>

            <GenerateScribeTreatmentButton
              reportId={reportId}
              reportType={reportType}
              patientId={patientId}
              doctorId={doctorId}
              sessionId={sessionId}
            />
          </>
        )}
      </div>

      {treatmentToShow && (
        <EnhancedTreatmentPlanModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          treatmentPlan={treatmentToShow}
          planId={treatmentToShow.id}
          patientId={patientId}
          doctorId={doctorId}
          sessionId={sessionId}
          analysisType={reportType}
          onPlanRefined={(refinedPlan) => {
            console.log('Plan refined:', refinedPlan);
            setShowModal(false);
          }}
        />
      )}
    </>
  );
};
