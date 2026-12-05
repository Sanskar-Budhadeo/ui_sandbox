import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Image as ImageIcon, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ComparisonResultsCard } from './ComparisonResultsCard';
import { useComparisonAnalysis } from '@/hooks/useComparisonAnalysis';
import { useToast } from '@/hooks/use-toast';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { TreatmentPlanModal } from './TreatmentPlanModal';

interface ComprehensiveFacialComparisonViewProps {
  comparisonData: any;
  treatmentContext?: any;
  sessionId?: string;
  baselineSessionId?: string;
  patientId?: string;
  doctorId?: string;
}

const facialAreas = [
  { key: 'forehead', label: 'Forehead' },
  { key: 'left_cheek', label: 'Left Cheek' },
  { key: 'right_cheek', label: 'Right Cheek' },
  { key: 'nose', label: 'Nose' },
  { key: 'chin', label: 'Chin' }
];

export const ComprehensiveFacialComparisonView: React.FC<ComprehensiveFacialComparisonViewProps> = ({
  comparisonData,
  treatmentContext,
  sessionId,
  baselineSessionId,
  patientId,
  doctorId
}) => {
  const [selectedArea, setSelectedArea] = useState('forehead');
  const [localComparisonData, setLocalComparisonData] = useState(comparisonData);
  const { isLoading, generateComparison, getComparisonBySession } = useComparisonAnalysis();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showRefineTreatmentModal, setShowRefineTreatmentModal] = useState(false);

  // Debug logging
  console.log('Component props:', { comparisonData, sessionId, baselineSessionId, patientId, doctorId });
  console.log('Local comparison data:', localComparisonData);
  console.log('Render condition check:', { 
    hasComparisonData: !!localComparisonData, 
    hasSessionId: !!sessionId, 
    hasBaselineSessionId: !!baselineSessionId,
    shouldShowGenerate: !localComparisonData && sessionId && baselineSessionId 
  });

  // Update local comparison data when props change
  useEffect(() => {
    setLocalComparisonData(comparisonData);
  }, [comparisonData]);

  // Check for existing comparison on mount
  useEffect(() => {
    const checkExistingComparison = async () => {
      if (sessionId && patientId && !localComparisonData) {
        const existingComparison = await getComparisonBySession(sessionId, patientId, 'facial');
        if (existingComparison) {
          setLocalComparisonData(existingComparison);
        }
      }
    };

    checkExistingComparison();
  }, [sessionId, patientId, localComparisonData, getComparisonBySession]);

  const handleGenerateComparison = async () => {
    if (!patientId || !doctorId || !baselineSessionId || !sessionId) {
      console.error('Missing required parameters for comparison generation');
      return;
    }

    const comparison = await generateComparison(
      patientId,
      doctorId,
      baselineSessionId,
      sessionId,
      'facial',
      ['facial']
    );

    if (comparison) {
      setLocalComparisonData(comparison);
    }
  };

  const handleRefineTreatment = () => {
    if (!localComparisonData?.id || !doctorId || !patientId || !baselineSessionId) {
      console.error('Missing required parameters for treatment refinement');
      toast({
        title: "Error",
        description: "Missing required data for treatment refinement.",
        variant: "destructive",
      });
      return;
    }

    setShowRefineTreatmentModal(true);
  };

  const handleTreatmentSaved = () => {
    toast({
      title: "✅ Refined Treatment Plan Saved",
      description: "The refined treatment plan has been saved and is ready for use.",
    });
    setShowRefineTreatmentModal(false);
  };

  const renderAreaSelector = () => (
    <div className="mb-6">
      <Select value={selectedArea} onValueChange={setSelectedArea}>
        <SelectTrigger className="w-64">
          <SelectValue placeholder="Select facial area" />
        </SelectTrigger>
        <SelectContent>
          {facialAreas.map((area) => (
            <SelectItem key={area.key} value={area.key}>
              {area.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const renderAreaComparison = (area: typeof facialAreas[0]) => {
    const visualChanges = localComparisonData?.visual_changes?.[area.key] || {};
    const insights = localComparisonData?.detailed_metrics?.[area.key]?.ai_insights || {};
    console.log(`Rendering area comparison for ${area.key}:`, {
      visualChanges,
      insights
    });

    return (
      <div className="space-y-6 mb-12">
        <h3 className="text-xl font-semibold mb-4">{area.label}</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-600">Baseline</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {visualChanges.before_image ? (
                <img 
                  src={visualChanges.before_image} 
                  alt={`Baseline ${area.label}`}
                  className="w-full aspect-square object-cover rounded-lg border"
                />
              ) : (
                <div className="w-full aspect-square bg-gray-100 rounded-lg border flex items-center justify-center">
                  <ImageIcon className="h-8 w-8 text-gray-400" />
                </div>
              )}
              <SafeMarkdown 
                content={insights.baseline_description || 'No baseline analysis available.'}
                className="mt-4 text-sm text-gray-600 prose prose-sm max-w-none"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-gray-600">Follow-up</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {visualChanges.after_image ? (
                <img 
                  src={visualChanges.after_image} 
                  alt={`Follow-up ${area.label}`}
                  className="w-full aspect-square object-cover rounded-lg border"
                />
              ) : (
                <div className="w-full aspect-square bg-gray-100 rounded-lg border flex items-center justify-center">
                  <ImageIcon className="h-8 w-8 text-gray-400" />
                </div>
              )}
              <SafeMarkdown 
                content={insights.followup_description || 'No follow-up analysis available.'}
                className="mt-4 text-sm text-gray-600 prose prose-sm max-w-none"
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="pt-6">
            <h4 className="font-semibold text-base mb-2">Changes & Observations</h4>
            <SafeMarkdown 
              content={insights.comparison_analysis || 'No comparison analysis available.'}
              className="text-gray-700 prose prose-sm max-w-none"
            />
          </CardContent>
        </Card>
      </div>
    );
  };

  const renderTreatmentEffectiveness = () => {
    // Treatment effectiveness is now a string from OpenAI analysis
    const effectiveness = localComparisonData?.treatment_effectiveness || '';
    
    // Filter treatment context for facial treatments only
    const facialTreatments = Array.isArray(treatmentContext) 
      ? treatmentContext.filter((treatment: any) => 
          treatment?.treatment_context === 'facial' || 
          treatment?.treatment_type === 'facial'
        )
      : [];
    
    return (
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Treatment Effectiveness Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <SafeMarkdown 
            content={
              typeof effectiveness === 'string' 
                ? effectiveness 
                : effectiveness.summary || 'Treatment effectiveness analysis not available.'
            }
            className="text-gray-700 prose prose-sm max-w-none"
          />
          
          {facialTreatments.length > 0 && (
            <div className="mt-6">
              <h4 className="font-semibold text-base mb-2">Active Facial Treatments</h4>
              <div className="space-y-2">
                {facialTreatments.map((treatment: any, index: number) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm font-medium">{treatment.plan_name || 'Facial Treatment Plan'}</p>
                    <p className="text-xs text-gray-600">Status: {treatment.approval_status}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Facial Analysis Comparison</h2>
        <p className="text-gray-600 mt-1">Before & After Analysis</p>
      </div>

      {/* Show comparison results or generate button */}
      {!localComparisonData && sessionId && baselineSessionId ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Comparison Analysis Available</h3>
            <p className="text-gray-600 text-center mb-6">
              Generate an AI-powered comparison analysis between baseline and follow-up images.
            </p>
            <Button 
              onClick={handleGenerateComparison}
              disabled={isLoading}
              size="lg"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating Analysis...
                </>
              ) : (
                'Generate Comparison Analysis'
              )}
            </Button>
          </CardContent>
        </Card>
      ) : localComparisonData ? (
        <>
          <ComparisonResultsCard 
            comparisonData={localComparisonData}
            onRefineTraintment={handleRefineTreatment}
            isLoading={false}
          />
          
          {renderAreaSelector()}
          
          {facialAreas.filter(area => area.key === selectedArea).map(area => 
            renderAreaComparison(area)
          )}

          {renderTreatmentEffectiveness()}
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">Analysis Not Available</h3>
            <p className="text-gray-600 text-center">
              Please ensure both baseline and follow-up images are available.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Refine Treatment Modal */}
      <TreatmentPlanModal
        open={showRefineTreatmentModal}
        onOpenChange={setShowRefineTreatmentModal}
        patientId={patientId || ''}
        analysisId={localComparisonData?.current_analysis_id || ''}
        sessionId={sessionId || ''}
        mode="refine"
        onTreatmentSaved={handleTreatmentSaved}
        comparisonData={localComparisonData}
        baselineSessionId={baselineSessionId}
        doctorId={doctorId}
      />
    </div>
  );
};