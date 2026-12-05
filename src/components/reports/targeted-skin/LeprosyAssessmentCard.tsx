import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Eye, CheckCircle, XCircle, AlertTriangle, ClipboardList } from 'lucide-react';

interface ClinicalSigns {
  hypopigmented_patches?: boolean;
  sensory_loss_likely?: string;
  patch_count?: number;
  nerve_thickening_visible?: boolean;
  skin_infiltration?: boolean;
}

interface LeprosyAssessmentCardProps {
  suspicionLevel?: string;
  clinicalSigns?: ClinicalSigns;
  whoClassification?: string;
  ridleyJopling?: string;
  recommendedTests?: string[];
  disabilityGrade?: string;
  rationale?: string;
  className?: string;
}

const getSuspicionConfig = (level?: string) => {
  switch (level) {
    case 'high':
      return { color: 'bg-scoring-critical text-white', label: 'High Suspicion' };
    case 'moderate':
      return { color: 'bg-scoring-average text-white', label: 'Moderate Suspicion' };
    case 'low':
      return { color: 'bg-scoring-good text-white', label: 'Low Suspicion' };
    case 'none':
      return { color: 'bg-scoring-excellent text-white', label: 'No Suspicion' };
    default:
      return { color: 'bg-muted text-foreground', label: 'Not Assessed' };
  }
};

const formatTestName = (test: string) => {
  const map: Record<string, string> = {
    'slit_skin_smear': 'Slit-Skin Smear',
    'skin_biopsy': 'Skin Biopsy',
    'nerve_conduction': 'Nerve Conduction Study',
    'lepromin_test': 'Lepromin Test',
  };
  return map[test] || test.replace(/_/g, ' ');
};

const BoolIndicator: React.FC<{ value?: boolean; label: string }> = ({ value, label }) => (
  <div className="flex items-center gap-2 p-2 rounded bg-muted/30">
    {value ? (
      <AlertTriangle className="h-4 w-4 text-scoring-poor flex-shrink-0" />
    ) : (
      <CheckCircle className="h-4 w-4 text-scoring-excellent flex-shrink-0" />
    )}
    <span className="text-sm text-foreground">{label}</span>
    <Badge variant="outline" className={cn('ml-auto text-xs', value ? 'border-scoring-poor text-scoring-poor' : 'border-scoring-excellent text-scoring-excellent')}>
      {value ? 'Present' : 'Absent'}
    </Badge>
  </div>
);

export const LeprosyAssessmentCard: React.FC<LeprosyAssessmentCardProps> = ({
  suspicionLevel = 'none',
  clinicalSigns,
  whoClassification,
  ridleyJopling,
  recommendedTests = [],
  disabilityGrade,
  rationale,
  className
}) => {
  const suspicionConfig = getSuspicionConfig(suspicionLevel);

  // Don't render if no suspicion
  if (suspicionLevel === 'none') return null;

  return (
    <Card className={cn(
      'shadow-md border-2',
      suspicionLevel === 'high' ? 'border-scoring-critical/50' : 'border-scoring-average/30',
      className
    )}>
      <CardHeader className="bg-muted/30 border-b border-border">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-foreground">
            <Eye className="h-5 w-5 text-scoring-average" />
            Leprosy / Hansen's Disease Assessment
          </div>
          <Badge className={suspicionConfig.color}>
            {suspicionConfig.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-5">
        {/* Clinical Signs Checklist */}
        {clinicalSigns && (
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">Clinical Signs</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <BoolIndicator value={clinicalSigns.hypopigmented_patches} label="Hypopigmented Patches" />
              <BoolIndicator value={clinicalSigns.nerve_thickening_visible} label="Nerve Thickening" />
              <BoolIndicator value={clinicalSigns.skin_infiltration} label="Skin Infiltration" />
              <div className="flex items-center gap-2 p-2 rounded bg-muted/30">
                <Eye className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm text-foreground">Sensory Loss</span>
                <Badge variant="outline" className="ml-auto text-xs capitalize">
                  {clinicalSigns.sensory_loss_likely?.replace(/_/g, ' ') || 'Not assessed'}
                </Badge>
              </div>
              {typeof clinicalSigns.patch_count === 'number' && (
                <div className="flex items-center gap-2 p-2 rounded bg-muted/30">
                  <ClipboardList className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-foreground">Patch Count</span>
                  <Badge variant="outline" className="ml-auto text-xs">
                    {clinicalSigns.patch_count}
                  </Badge>
                </div>
              )}
            </div>
          </div>
        )}

        {/* WHO & Ridley-Jopling Classification */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {whoClassification && whoClassification !== 'not_applicable' && (
            <div className="p-3 bg-muted/30 rounded-lg">
              <span className="text-xs text-muted-foreground">WHO Classification</span>
              <p className="font-semibold text-foreground text-sm capitalize">
                {whoClassification.replace(/_/g, ' ')}
              </p>
            </div>
          )}
          {ridleyJopling && ridleyJopling !== 'not_applicable' && (
            <div className="p-3 bg-muted/30 rounded-lg">
              <span className="text-xs text-muted-foreground">Ridley-Jopling</span>
              <p className="font-semibold text-foreground text-sm">{ridleyJopling}</p>
            </div>
          )}
          {disabilityGrade && disabilityGrade !== 'not_applicable' && (
            <div className="p-3 bg-muted/30 rounded-lg">
              <span className="text-xs text-muted-foreground">Disability Grade</span>
              <p className="font-semibold text-foreground text-sm">Grade {disabilityGrade}</p>
            </div>
          )}
        </div>

        {/* Recommended Tests */}
        {recommendedTests.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-2">Recommended Investigations</h4>
            <div className="flex flex-wrap gap-2">
              {recommendedTests.map((test, idx) => (
                <Badge key={idx} variant="outline" className="bg-muted/50 text-foreground">
                  {formatTestName(test)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Rationale */}
        {rationale && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border-l-4 border-scoring-average rounded">
            <p className="text-sm text-foreground italic">{rationale}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
