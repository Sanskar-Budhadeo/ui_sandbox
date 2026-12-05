import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Target, Clock, AlertTriangle, Calendar, TrendingUp } from 'lucide-react';

interface EvidenceBasedTreatmentCardProps {
  analysis: any;
}

export const EvidenceBasedTreatmentCard: React.FC<EvidenceBasedTreatmentCardProps> = ({ analysis }) => {
  const recommendations = analysis.overall_analysis?.evidence_based_recommendations;
  const followUpProtocol = analysis.overall_analysis?.follow_up_protocol;
  const prognosisAssessment = analysis.overall_analysis?.comprehensive_clinical_assessment?.prognosis_assessment;

  if (!recommendations) {
    return null;
  }

  const getEvidenceLevelColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'a': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-950/20 dark:text-green-300 dark:border-green-800';
      case 'b': return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/20 dark:text-blue-300 dark:border-blue-800';
      case 'c': return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/20 dark:text-amber-300 dark:border-amber-800';
      default: return 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-950/20 dark:text-gray-300 dark:border-gray-800';
    }
  };

  return (
    <Card className="evidence-based-treatment-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5 text-category-medicine" />
          Evidence-Based Treatment Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* First-Line Treatments */}
        {recommendations.first_line_treatments && recommendations.first_line_treatments.length > 0 && (
          <div>
            <h4 className="font-semibold mb-3 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-600" />
              First-Line Treatments
            </h4>
            <div className="space-y-3">
              {recommendations.first_line_treatments.map((treatment: any, index: number) => (
                <div key={index} className="bg-green-50/50 dark:bg-green-950/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="font-medium">{treatment.treatment || 'Treatment not specified'}</h5>
                    <Badge className={getEvidenceLevelColor(treatment.evidence_level)} variant="outline">
                      Level {treatment.evidence_level || 'Unknown'} Evidence
                    </Badge>
                  </div>
                  
                  {treatment.clinical_rationale && (
                    <p className="text-sm text-muted-foreground mb-2 leading-relaxed">
                      <strong>Rationale:</strong> {treatment.clinical_rationale}
                    </p>
                  )}
                  
                  {treatment.expected_timeline && (
                    <p className="text-sm text-green-700 dark:text-green-300 mb-2">
                      <strong>Expected Timeline:</strong> {treatment.expected_timeline}
                    </p>
                  )}
                  
                  {treatment.monitoring_parameters && treatment.monitoring_parameters.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-1">Monitoring Parameters:</p>
                      <ul className="text-sm text-muted-foreground list-disc pl-4">
                        {treatment.monitoring_parameters.map((param: string, idx: number) => (
                          <li key={idx}>{param}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Combination Therapy Rationale */}
        {recommendations.combination_therapy_rationale && (
          <>
            <Separator />
            <div className="bg-blue-50/50 dark:bg-blue-950/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
              <h4 className="font-semibold mb-2 text-blue-900 dark:text-blue-100">Combination Therapy Rationale</h4>
              <p className="text-blue-800 dark:text-blue-200 leading-relaxed">
                {recommendations.combination_therapy_rationale}
              </p>
            </div>
          </>
        )}

        {/* Contraindications */}
        {recommendations.contraindications && recommendations.contraindications.length > 0 && (
          <>
            <Separator />
            <div className="bg-red-50/50 dark:bg-red-950/20 p-4 rounded-lg border border-red-200 dark:border-red-800">
              <h4 className="font-semibold mb-2 text-red-900 dark:text-red-100 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                Contraindications
              </h4>
              <ul className="text-red-800 dark:text-red-200 list-disc pl-4 space-y-1">
                {recommendations.contraindications.map((contraindication: string, index: number) => (
                  <li key={index}>{contraindication}</li>
                ))}
              </ul>
            </div>
          </>
        )}

        {/* Follow-Up Protocol */}
        {followUpProtocol && (
          <>
            <Separator />
            <div>
              <h4 className="font-semibold mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-category-medicine" />
                Follow-Up Protocol
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {followUpProtocol.initial_assessment && (
                  <div className="bg-muted/50 p-3 rounded-lg">
                    <h5 className="font-medium text-sm mb-1">Initial Assessment</h5>
                    <p className="text-sm text-muted-foreground">{followUpProtocol.initial_assessment}</p>
                  </div>
                )}
                
                {followUpProtocol.response_evaluation && (
                  <div className="bg-muted/50 p-3 rounded-lg">
                    <h5 className="font-medium text-sm mb-1">Response Evaluation</h5>
                    <p className="text-sm text-muted-foreground">{followUpProtocol.response_evaluation}</p>
                  </div>
                )}
                
                {followUpProtocol.long_term_monitoring && (
                  <div className="bg-muted/50 p-3 rounded-lg">
                    <h5 className="font-medium text-sm mb-1">Long-term Monitoring</h5>
                    <p className="text-sm text-muted-foreground">{followUpProtocol.long_term_monitoring}</p>
                  </div>
                )}
                
                {followUpProtocol.clinical_endpoints && followUpProtocol.clinical_endpoints.length > 0 && (
                  <div className="bg-muted/50 p-3 rounded-lg">
                    <h5 className="font-medium text-sm mb-1">Clinical Endpoints</h5>
                    <ul className="text-sm text-muted-foreground list-disc pl-4">
                      {followUpProtocol.clinical_endpoints.map((endpoint: string, index: number) => (
                        <li key={index}>{endpoint}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Prognosis Assessment */}
        {prognosisAssessment && (
          <>
            <Separator />
            <div>
              <h4 className="font-semibold mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-category-medicine" />
                Prognosis Assessment
              </h4>
              <div className="space-y-3">
                {prognosisAssessment.short_term_6months && (
                  <div className="bg-green-50/50 dark:bg-green-950/20 p-3 rounded-lg">
                    <h5 className="font-medium text-sm text-green-900 dark:text-green-100 mb-1">Short-term (6 months)</h5>
                    <p className="text-sm text-green-700 dark:text-green-300">{prognosisAssessment.short_term_6months}</p>
                  </div>
                )}
                
                {prognosisAssessment.long_term_2years && (
                  <div className="bg-blue-50/50 dark:bg-blue-950/20 p-3 rounded-lg">
                    <h5 className="font-medium text-sm text-blue-900 dark:text-blue-100 mb-1">Long-term (2 years)</h5>
                    <p className="text-sm text-blue-700 dark:text-blue-300">{prognosisAssessment.long_term_2years}</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};