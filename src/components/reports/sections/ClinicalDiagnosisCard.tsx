import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Stethoscope, ClipboardList } from 'lucide-react';

interface ClinicalDiagnosisCardProps {
  overallAnalysis: {
    overall_health_score: number;
    primary_diagnosis?: {
      diagnosis: string;
      confidence_score: number;
      stage?: string;
      severity?: string;
    };
    differential_diagnoses?: Array<{
      diagnosis: string;
      likelihood: string;
      supporting_evidence: string[];
    }>;
    triage_level?: string;
    clinical_summary?: string;
    treatment_priority: string;
    professional_consultation_needed: boolean;
    recommended_follow_up: string;
  };
}

export const ClinicalDiagnosisCard: React.FC<ClinicalDiagnosisCardProps> = ({
  overallAnalysis
}) => {
  const getTriageLevelColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'urgent': return 'bg-red-100 text-red-800 border-red-200';
      case 'semi-urgent': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'routine': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getPrimaryDiagnosisColor = (confidence: number) => {
    if (confidence >= 90) return 'bg-green-100 text-green-800 border-green-200';
    if (confidence >= 75) return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    return 'bg-orange-100 text-orange-800 border-orange-200';
  };

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
        <CardTitle className="text-xl text-blue-800 flex items-center gap-2">
          <Stethoscope className="h-5 w-5" />
          Clinical Diagnosis & Assessment
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Primary Diagnosis */}
        {overallAnalysis.primary_diagnosis && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Primary Diagnosis
            </h3>
            <div className={`p-4 rounded-lg border ${getPrimaryDiagnosisColor(overallAnalysis.primary_diagnosis.confidence_score)}`}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold text-lg">{overallAnalysis.primary_diagnosis.diagnosis}</h4>
                <Badge variant="secondary">
                  {overallAnalysis.primary_diagnosis.confidence_score}% confidence
                </Badge>
              </div>
              {overallAnalysis.primary_diagnosis.stage && (
                <p className="text-sm mb-1">
                  <span className="font-medium">Stage:</span> {overallAnalysis.primary_diagnosis.stage}
                </p>
              )}
              {overallAnalysis.primary_diagnosis.severity && (
                <p className="text-sm">
                  <span className="font-medium">Severity:</span> {overallAnalysis.primary_diagnosis.severity}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Triage Level */}
        {overallAnalysis.triage_level && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">Triage Level</h3>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border ${getTriageLevelColor(overallAnalysis.triage_level)}`}>
              <AlertTriangle className="h-4 w-4" />
              <span className="font-medium">{overallAnalysis.triage_level.toUpperCase()}</span>
            </div>
          </div>
        )}

        {/* Differential Diagnoses */}
        {overallAnalysis.differential_diagnoses && overallAnalysis.differential_diagnoses.length > 0 && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">Differential Diagnoses</h3>
            <div className="space-y-3">
              {overallAnalysis.differential_diagnoses.map((diagnosis, index) => (
                <div key={index} className="p-3 bg-gray-50 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium">{diagnosis.diagnosis}</h4>
                    <Badge variant="outline" className="text-xs">
                      {diagnosis.likelihood} likelihood
                    </Badge>
                  </div>
                  {diagnosis.supporting_evidence && diagnosis.supporting_evidence.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-600 mb-1">Supporting Evidence:</p>
                      <ul className="text-xs text-gray-700 space-y-1">
                        {diagnosis.supporting_evidence.map((evidence, evidenceIndex) => (
                          <li key={evidenceIndex} className="flex items-start gap-1">
                            <span className="w-1 h-1 rounded-full bg-gray-400 mt-1.5 flex-shrink-0" />
                            {evidence}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clinical Summary */}
        {overallAnalysis.clinical_summary && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">Clinical Summary</h3>
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-blue-800 text-sm leading-relaxed">
                {overallAnalysis.clinical_summary}
              </p>
            </div>
          </div>
        )}

        {/* Treatment Priority & Follow-up */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h4 className="font-medium text-gray-800 mb-2">Treatment Priority</h4>
            <Badge 
              variant={overallAnalysis.treatment_priority === 'urgent' ? 'destructive' : 'outline'}
              className="text-sm"
            >
              {overallAnalysis.treatment_priority.toUpperCase()}
            </Badge>
          </div>
          <div>
            <h4 className="font-medium text-gray-800 mb-2">Consultation Required</h4>
            <Badge 
              variant={overallAnalysis.professional_consultation_needed ? 'destructive' : 'default'}
              className="text-sm"
            >
              {overallAnalysis.professional_consultation_needed ? 'Yes' : 'No'}
            </Badge>
          </div>
        </div>

        {/* Follow-up Recommendation */}
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <h4 className="font-medium text-green-800 mb-2">Follow-up Recommendation</h4>
          <p className="text-green-700 text-sm">{overallAnalysis.recommended_follow_up}</p>
        </div>
      </CardContent>
    </Card>
  );
};