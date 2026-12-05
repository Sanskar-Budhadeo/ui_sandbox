import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ComprehensiveFacialComparisonView } from './ComprehensiveFacialComparisonView';
import { ComprehensiveHairComparisonView } from './ComprehensiveHairComparisonView';
import { TargetedSkinComparisonView } from './TargetedSkinComparisonView';

interface ComparisonDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  comparison: any;
  patientId: string;
  doctorId: string;
}

export function ComparisonDetailsModal({
  isOpen,
  onClose,
  comparison,
  patientId,
  doctorId,
}: ComparisonDetailsModalProps) {
  if (!comparison) return null;

  const getAnalysisTypeDisplay = (type: string) => {
    switch (type) {
      case 'facial':
      case 'skin_facial':
        return 'Facial Analysis';
      case 'hair':
        return 'Hair Analysis';
      case 'targeted_skin':
        return 'Targeted Skin Analysis';
      default:
        return 'Analysis';
    }
  };

  const getAnalysisTypeColor = (type: string) => {
    switch (type) {
      case 'facial':
      case 'skin_facial':
        return 'bg-category-skin-light text-category-skin';
      case 'hair':
        return 'bg-category-hair-light text-category-hair';
      case 'targeted_skin':
        return 'bg-category-skin-light text-category-skin';
      default:
        return 'bg-secondary text-secondary-foreground';
    }
  };

  const renderComparisonContent = () => {
    const analysisType = comparison.analysis_type;

    switch (analysisType) {
      case 'facial':
      case 'skin_facial':
        return (
          <ComprehensiveFacialComparisonView
            comparisonData={comparison}
            baselineSessionId={comparison.baseline_session_id}
            sessionId={comparison.followup_session_id}
            patientId={patientId}
            doctorId={doctorId}
          />
        );
      case 'hair':
        return (
          <ComprehensiveHairComparisonView
            comparisonData={comparison}
            treatmentContext={comparison.treatment_context}
          />
        );
      case 'targeted_skin':
        return (
          <TargetedSkinComparisonView
            comparisonData={comparison}
            treatmentContext={comparison.treatment_context}
          />
        );
      default:
        return (
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              Unsupported analysis type: {analysisType}
            </p>
          </div>
        );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span>Comparison Details</span>
            <Badge className={getAnalysisTypeColor(comparison.analysis_type)}>
              {getAnalysisTypeDisplay(comparison.analysis_type)}
            </Badge>
            <span className="text-sm font-normal text-muted-foreground">
              Generated {new Date(comparison.created_at).toLocaleDateString()}
            </span>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {renderComparisonContent()}
        </div>
      </DialogContent>
    </Dialog>
  );
}