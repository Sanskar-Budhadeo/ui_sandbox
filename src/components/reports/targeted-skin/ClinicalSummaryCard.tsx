import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, TrendingUp, Activity, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ClinicalSummaryCardProps {
  primaryDiagnosis?: {
    name: string;
    confidence_percent?: number;
    clinical_rationale?: string;
  };
  differentialDiagnoses?: Array<{
    name: string;
    likelihood?: string;
    clinical_rationale?: string;
  }>;
  clinicalSeverity?: {
    inflammation_grade?: number;
    surface_involvement_percent?: number;
    functional_impact?: string;
  };
  severityRationale?: string;
  urgencyRationale?: string;
  functionalImpactRationale?: string;
  className?: string;
}

export const ClinicalSummaryCard: React.FC<ClinicalSummaryCardProps> = ({
  primaryDiagnosis,
  differentialDiagnoses,
  clinicalSeverity,
  severityRationale,
  urgencyRationale,
  functionalImpactRationale,
  className,
}) => {
  const getSeverityColor = (grade?: number) => {
    if (!grade) return 'bg-neutral-500';
    if (grade === 0) return 'bg-scoring-excellent';
    if (grade === 1) return 'bg-scoring-good';
    if (grade === 2) return 'bg-scoring-average';
    if (grade === 3) return 'bg-scoring-poor';
    return 'bg-scoring-critical';
  };

  const getSeverityLabel = (grade?: number) => {
    if (!grade) return 'Not Assessed';
    if (grade === 0) return 'None';
    if (grade === 1) return 'Mild';
    if (grade === 2) return 'Moderate';
    if (grade === 3) return 'Severe';
    return 'Critical';
  };

  return (
    <Card className={cn('shadow-md', className)}>
      <CardHeader className="bg-category-skin-light border-b border-category-skin/20">
        <CardTitle className="text-category-skin flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Clinical Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Primary Diagnosis */}
        {primaryDiagnosis && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Primary Diagnosis
            </h4>
            <div className="flex items-center justify-between">
              <p className="text-lg font-bold text-foreground">
                {primaryDiagnosis.name}
              </p>
              {primaryDiagnosis.confidence_percent && (
                <Badge variant="outline" className="ml-2">
                  {primaryDiagnosis.confidence_percent}% confidence
                </Badge>
              )}
            </div>
            {primaryDiagnosis.clinical_rationale && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-4 w-4 text-muted-foreground cursor-help inline-block ml-2" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-md p-3">
                    <p className="text-xs font-semibold mb-1">Clinical Rationale:</p>
                    <p className="text-sm italic">{primaryDiagnosis.clinical_rationale}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        )}

        {/* Clinical Severity Metrics */}
        {clinicalSeverity && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Severity Metrics
            </h4>
            <div className="grid grid-cols-2 gap-4">
              {clinicalSeverity.inflammation_grade !== undefined && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Inflammation Grade</p>
                  <div className="flex items-center gap-2">
                    <Badge className={cn(getSeverityColor(clinicalSeverity.inflammation_grade), 'text-white')}>
                      {getSeverityLabel(clinicalSeverity.inflammation_grade)}
                    </Badge>
                  </div>
                </div>
              )}
              {clinicalSeverity.surface_involvement_percent !== undefined && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Surface Involvement</p>
                  <p className="text-xl font-bold text-foreground">
                    {clinicalSeverity.surface_involvement_percent}%
                  </p>
                </div>
              )}
            </div>
            {clinicalSeverity.functional_impact && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Functional Impact</p>
                <p className="text-sm text-foreground">{clinicalSeverity.functional_impact}</p>
              </div>
            )}
            <div className="flex items-center gap-2 mt-3">
              {severityRationale && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground cursor-help">
                        <Info className="h-4 w-4" />
                        <span>Severity Rationale</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md p-3">
                      <p className="text-sm italic">{severityRationale}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              {functionalImpactRationale && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground cursor-help">
                        <Info className="h-4 w-4" />
                        <span>Functional Impact Rationale</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md p-3">
                      <p className="text-sm italic">{functionalImpactRationale}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          </div>
        )}

        {/* Differential Diagnoses */}
        {differentialDiagnoses && differentialDiagnoses.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Differential Diagnoses
            </h4>
            <div className="space-y-2">
              {differentialDiagnoses.slice(0, 3).map((diff, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-foreground font-medium">{diff.name}</span>
                    {diff.likelihood && (
                      <Badge variant="outline" className="text-xs">
                        {diff.likelihood}
                      </Badge>
                    )}
                  </div>
                  {diff.clinical_rationale && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-3 w-3 text-muted-foreground cursor-help inline-block ml-1" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md p-3">
                          <p className="text-sm italic">{diff.clinical_rationale}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
