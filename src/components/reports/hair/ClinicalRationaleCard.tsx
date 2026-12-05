import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, AlertCircle, Target } from 'lucide-react';

interface ClinicalRationaleCardProps {
  analysis: any;
}

export const ClinicalRationaleCard: React.FC<ClinicalRationaleCardProps> = ({ analysis }) => {
  const overallAnalysis = analysis.overall_analysis;
  const primaryDiagnosis = overallAnalysis?.primary_diagnosis;

  if (!primaryDiagnosis) {
    return null;
  }

  return (
    <Card className="clinical-rationale-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-category-medicine" />
          Clinical Rationale & Evidence
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Primary Diagnosis Rationale */}
          <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-blue-900 dark:text-blue-100">Primary Diagnosis Rationale</h4>
              <Badge variant="outline" className="border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-300">
                {primaryDiagnosis.confidence_percentage || 85}% Confidence
              </Badge>
            </div>
            <p className="text-blue-800 dark:text-blue-200 leading-relaxed">
              {primaryDiagnosis.clinical_rationale || 'Detailed clinical reasoning not available'}
            </p>
          </div>

          {/* Supporting Evidence */}
          {primaryDiagnosis.supporting_evidence && primaryDiagnosis.supporting_evidence.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
              <h4 className="font-semibold text-amber-900 dark:text-amber-100 mb-3 flex items-center gap-2">
                <Target className="h-4 w-4" />
                Supporting Evidence
              </h4>
              <ul className="list-disc pl-4 text-amber-800 dark:text-amber-200 space-y-1">
                {primaryDiagnosis.supporting_evidence.map((evidence: string, index: number) => (
                  <li key={index} className="leading-relaxed">{evidence}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Pathophysiology */}
          {primaryDiagnosis.pathophysiology && (
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-3 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Pathophysiology
              </h4>
              <p className="text-green-800 dark:text-green-200 leading-relaxed">
                {primaryDiagnosis.pathophysiology}
              </p>
            </div>
          )}

          {/* Clinical Correlation */}
          {overallAnalysis?.comprehensive_clinical_assessment?.clinical_correlation && (
            <div className="bg-purple-50 dark:bg-purple-950/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
              <h4 className="font-semibold text-purple-900 dark:text-purple-100 mb-3">Clinical Correlation</h4>
              <p className="text-purple-800 dark:text-purple-200 leading-relaxed">
                {overallAnalysis.comprehensive_clinical_assessment.clinical_correlation}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};