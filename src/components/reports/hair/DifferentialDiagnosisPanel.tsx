import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitCompare, CheckCircle, XCircle } from 'lucide-react';

interface DifferentialDiagnosisPanelProps {
  analysis: any;
}

export const DifferentialDiagnosisPanel: React.FC<DifferentialDiagnosisPanelProps> = ({ analysis }) => {
  const differentialDiagnosesRaw = analysis?.overall_analysis?.differential_diagnoses || [];
  const differentialDiagnoses = (differentialDiagnosesRaw as any[])
    .filter(Boolean)
    .filter((d) => {
      if (typeof d === 'string') {
        return !/^Condition\s+\d+$/i.test(d);
      }
      const name = d.name || d.diagnosis || '';
      return !/^Condition\s+\d+$/i.test(name);
    });

  // If no overall analysis exists, show a message indicating analysis is incomplete
  if (!analysis?.overall_analysis) {
    return (
      <Card className="differential-diagnosis-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-category-medicine" />
            Differential Diagnoses
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-muted/50 p-4 rounded-lg">
            <p className="text-muted-foreground text-sm">
              Analysis is incomplete. Differential diagnoses will be available once the comprehensive analysis is finished. Please try regenerating the analysis.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!differentialDiagnoses || differentialDiagnoses.length === 0) {
    return null;
  }

  return (
    <Card className="differential-diagnosis-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-category-medicine" />
          Differential Diagnoses
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {differentialDiagnoses.map((diff: any, index: number) => (
            <div key={index} className="border-l-4 border-orange-400 pl-4 mb-4 bg-orange-50/50 dark:bg-orange-950/20 p-4 rounded-r-lg">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold text-lg">{diff.name || diff.diagnosis || 'Unknown Diagnosis'}</h4>
                <Badge variant="outline" className="border-orange-400 text-orange-700 dark:text-orange-300">
                  {diff.confidence_percent || diff.probability_percentage || 0}% Probability
                </Badge>
              </div>
              
              {(diff.rationale || diff.clinical_rationale) && (
                <p className="text-sm text-muted-foreground mb-3 leading-relaxed">
                  {diff.rationale || diff.clinical_rationale}
                </p>
              )}

              {diff.distinguishing_features && (
                <div className="mb-3">
                  <h5 className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
                    Key Distinguishing Features
                  </h5>
                  <p className="text-xs text-blue-700 dark:text-blue-300">
                    {diff.distinguishing_features}
                  </p>
                </div>
              )}

              {diff.additional_tests_needed && diff.additional_tests_needed.length > 0 && (
                <div className="mb-3">
                  <h5 className="text-xs font-medium text-purple-600 dark:text-purple-400 mb-2">
                    Additional Tests Recommended
                  </h5>
                  <ul className="text-xs text-purple-700 dark:text-purple-300 space-y-1">
                    {diff.additional_tests_needed.map((test: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-1">
                        <span className="text-purple-500">•</span>
                        <span>{test}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};