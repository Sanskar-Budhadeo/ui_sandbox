import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Shield, AlertTriangle, Microscope, Activity } from 'lucide-react';

interface CancerTypeProbability {
  type: string;
  probability_percent: number;
  clinical_evidence?: string;
  dermoscopy_features?: string[];
}

interface BiopsyRecommendation {
  recommended: boolean;
  urgency?: string;
  type?: string;
  rationale?: string;
}

interface DermoscopyFindings {
  pattern?: string;
  specific_structures?: string[];
  vascular_pattern?: string;
}

interface CancerScreeningPanelProps {
  overallCancerRiskScore?: number;
  cancerTypeProbabilities?: CancerTypeProbability[];
  biopsyRecommendation?: BiopsyRecommendation;
  dermoscopyFindings?: DermoscopyFindings;
  className?: string;
}

const getRiskColor = (score: number) => {
  if (score >= 70) return 'bg-scoring-critical';
  if (score >= 50) return 'bg-scoring-poor';
  if (score >= 30) return 'bg-scoring-average';
  if (score >= 15) return 'bg-scoring-good';
  return 'bg-scoring-excellent';
};

const getRiskLabel = (score: number) => {
  if (score >= 70) return 'High Risk';
  if (score >= 50) return 'Moderate-High';
  if (score >= 30) return 'Moderate';
  if (score >= 15) return 'Low';
  return 'Minimal';
};

const getUrgencyConfig = (urgency?: string) => {
  switch (urgency) {
    case 'immediate_48hrs':
      return { color: 'bg-scoring-critical text-white', label: 'Immediate (48hrs)' };
    case 'urgent_1wk':
      return { color: 'bg-scoring-poor text-white', label: 'Urgent (1 week)' };
    case 'routine_4wks':
      return { color: 'bg-scoring-average text-white', label: 'Routine (4 weeks)' };
    case 'not_needed':
      return { color: 'bg-scoring-excellent text-white', label: 'Not Needed' };
    default:
      return { color: 'bg-muted text-foreground', label: urgency || 'Pending' };
  }
};

const formatCancerType = (type: string) => {
  const map: Record<string, string> = {
    'BCC': 'Basal Cell Carcinoma',
    'SCC': 'Squamous Cell Carcinoma',
    'melanoma': 'Melanoma',
    'merkel_cell': 'Merkel Cell Carcinoma',
    'kaposi_sarcoma': 'Kaposi Sarcoma',
    'other': 'Other Malignancy',
  };
  return map[type] || type;
};

export const CancerScreeningPanel: React.FC<CancerScreeningPanelProps> = ({
  overallCancerRiskScore = 0,
  cancerTypeProbabilities = [],
  biopsyRecommendation,
  dermoscopyFindings,
  className
}) => {
  const urgencyConfig = getUrgencyConfig(biopsyRecommendation?.urgency);

  return (
    <Card className={cn('shadow-md border-2', overallCancerRiskScore >= 50 ? 'border-scoring-poor/50' : 'border-border', className)}>
      <CardHeader className="bg-muted/30 border-b border-border">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-foreground">
            <Shield className="h-5 w-5 text-scoring-poor" />
            Cancer Screening Panel
          </div>
          <Badge className={cn(getRiskColor(overallCancerRiskScore), 'text-white')}>
            {getRiskLabel(overallCancerRiskScore)} — {overallCancerRiskScore}%
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Cancer Type Probability Bars */}
        {cancerTypeProbabilities.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">Cancer Type Probabilities</h4>
            <div className="space-y-3">
              {cancerTypeProbabilities.map((ct, idx) => (
                <div key={idx}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-foreground">{formatCancerType(ct.type)}</span>
                    <span className="text-sm font-bold text-foreground">{ct.probability_percent}%</span>
                  </div>
                  <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', getRiskColor(ct.probability_percent))}
                      style={{ width: `${Math.min(ct.probability_percent, 100)}%` }}
                    />
                  </div>
                  {ct.clinical_evidence && (
                    <p className="text-xs text-muted-foreground mt-1 italic">{ct.clinical_evidence}</p>
                  )}
                  {ct.dermoscopy_features && ct.dermoscopy_features.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {ct.dermoscopy_features.map((f, i) => (
                        <Badge key={i} variant="outline" className="text-xs">{f.replace(/_/g, ' ')}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Biopsy Recommendation */}
        {biopsyRecommendation && (
          <div className={cn(
            'p-4 rounded-lg border-l-4',
            biopsyRecommendation.recommended
              ? 'border-scoring-poor bg-red-50 dark:bg-red-950/20'
              : 'border-scoring-excellent bg-green-50 dark:bg-green-950/20'
          )}>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-foreground flex items-center gap-2">
                <Microscope className="h-4 w-4" />
                Biopsy Decision Support
              </h4>
              <Badge className={urgencyConfig.color}>
                {urgencyConfig.label}
              </Badge>
            </div>
            {biopsyRecommendation.recommended && biopsyRecommendation.type && (
              <p className="text-sm text-foreground mb-1">
                <strong>Recommended type:</strong> {biopsyRecommendation.type} biopsy
              </p>
            )}
            {biopsyRecommendation.rationale && (
              <p className="text-sm text-muted-foreground italic">{biopsyRecommendation.rationale}</p>
            )}
            {!biopsyRecommendation.recommended && (
              <p className="text-sm text-scoring-excellent font-medium">No biopsy indicated at this time</p>
            )}
          </div>
        )}

        {/* Dermoscopy Findings */}
        {dermoscopyFindings && (dermoscopyFindings.pattern || dermoscopyFindings.specific_structures?.length) && (
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-category-skin" />
              Dermoscopy Pattern Analysis
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {dermoscopyFindings.pattern && (
                <div className="p-3 bg-muted/30 rounded-lg">
                  <span className="text-xs text-muted-foreground">Global Pattern</span>
                  <p className="font-medium text-foreground text-sm capitalize">
                    {dermoscopyFindings.pattern.replace(/_/g, ' ')}
                  </p>
                </div>
              )}
              {dermoscopyFindings.vascular_pattern && (
                <div className="p-3 bg-muted/30 rounded-lg">
                  <span className="text-xs text-muted-foreground">Vascular Pattern</span>
                  <p className="font-medium text-foreground text-sm capitalize">
                    {dermoscopyFindings.vascular_pattern.replace(/_/g, ' ')}
                  </p>
                </div>
              )}
              {dermoscopyFindings.specific_structures && dermoscopyFindings.specific_structures.length > 0 && (
                <div className="p-3 bg-muted/30 rounded-lg md:col-span-1">
                  <span className="text-xs text-muted-foreground">Specific Structures</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {dermoscopyFindings.specific_structures.map((s, i) => (
                      <Badge key={i} variant="outline" className="text-xs capitalize">
                        {s.replace(/_/g, ' ')}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Alert for high risk */}
        {overallCancerRiskScore >= 50 && (
          <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-scoring-poor/30 rounded-lg flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-scoring-poor mt-0.5 flex-shrink-0" />
            <p className="text-sm text-foreground">
              <strong>Elevated cancer risk detected.</strong> Immediate dermatologist consultation and biopsy are strongly recommended.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
