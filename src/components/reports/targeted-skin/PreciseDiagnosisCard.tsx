import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { FileText, CheckCircle, AlertCircle, HelpCircle, Search } from 'lucide-react';

interface DiagnosticPathwayStep {
  step: number;
  test: string;
  purpose?: string;
  priority?: string;
}

interface PreciseDiagnosisCardProps {
  icd10Code?: string;
  icd10Description?: string;
  clinicalStage?: string;
  diagnosticCertainty?: string;
  diagnosticPathway?: DiagnosticPathwayStep[];
  className?: string;
}

const getCertaintyConfig = (certainty?: string) => {
  switch (certainty) {
    case 'confirmed':
      return { color: 'bg-scoring-excellent text-white', icon: CheckCircle, label: 'Confirmed' };
    case 'probable':
      return { color: 'bg-scoring-good text-white', icon: CheckCircle, label: 'Probable' };
    case 'possible':
      return { color: 'bg-scoring-average text-white', icon: HelpCircle, label: 'Possible' };
    case 'suspected':
      return { color: 'bg-scoring-poor text-white', icon: AlertCircle, label: 'Suspected' };
    default:
      return { color: 'bg-muted text-foreground', icon: HelpCircle, label: 'Pending' };
  }
};

const getPriorityBadge = (priority?: string) => {
  if (priority === 'immediate') return 'bg-scoring-critical text-white';
  return 'bg-muted text-foreground';
};

export const PreciseDiagnosisCard: React.FC<PreciseDiagnosisCardProps> = ({
  icd10Code,
  icd10Description,
  clinicalStage,
  diagnosticCertainty,
  diagnosticPathway = [],
  className
}) => {
  const certaintyConfig = getCertaintyConfig(diagnosticCertainty);
  const CertaintyIcon = certaintyConfig.icon;

  return (
    <Card className={cn('shadow-md', className)}>
      <CardHeader className="bg-muted/30 border-b border-border">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-foreground">
            <FileText className="h-5 w-5 text-category-skin" />
            Precise Diagnosis
          </div>
          <Badge className={cn(certaintyConfig.color, 'flex items-center gap-1')}>
            <CertaintyIcon className="h-3 w-3" />
            {certaintyConfig.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-5">
        {/* ICD-10 Code Display */}
        <div className="flex items-start gap-4">
          {icd10Code && (
            <div className="bg-category-skin/10 border-2 border-category-skin/30 rounded-lg px-4 py-3 text-center min-w-[100px]">
              <span className="text-xs text-muted-foreground block">ICD-10</span>
              <span className="text-xl font-bold text-category-skin">{icd10Code}</span>
            </div>
          )}
          <div className="flex-1">
            {icd10Description && (
              <p className="text-lg font-semibold text-foreground">{icd10Description}</p>
            )}
            {clinicalStage && (
              <div className="mt-2">
                <Badge variant="outline" className="text-sm">
                  Stage: {clinicalStage}
                </Badge>
              </div>
            )}
          </div>
        </div>

        {/* Diagnostic Pathway */}
        {diagnosticPathway.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Search className="h-4 w-4 text-category-skin" />
              Diagnostic Pathway
            </h4>
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-[18px] top-6 bottom-2 w-0.5 bg-border" />
              <div className="space-y-3">
                {diagnosticPathway.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-3 relative">
                    <div className={cn(
                      'w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 z-10',
                      step.priority === 'immediate' ? 'bg-scoring-poor text-white' : 'bg-category-skin/20 text-category-skin'
                    )}>
                      {step.step}
                    </div>
                    <div className="flex-1 p-3 bg-muted/30 rounded-lg">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-foreground text-sm">{step.test}</p>
                        <div className="flex items-center gap-2">
                          {step.priority && (
                            <Badge className={cn('text-xs', getPriorityBadge(step.priority))}>
                              {step.priority}
                            </Badge>
                          )}
                          {step.purpose && (
                            <Badge variant="outline" className="text-xs capitalize">
                              {step.purpose.replace(/_/g, ' ')}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
