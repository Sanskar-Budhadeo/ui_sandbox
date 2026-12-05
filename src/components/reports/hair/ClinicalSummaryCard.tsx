import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stethoscope, AlertTriangle, Eye, TrendingUp, CheckCircle2, AlertCircle } from "lucide-react";
import { DatabaseComprehensiveHairAnalysis } from "@/types/database-hair-analysis";

interface ClinicalSummaryCardProps {
  analysis: DatabaseComprehensiveHairAnalysis;
}

export const ClinicalSummaryCard: React.FC<ClinicalSummaryCardProps> = ({ analysis }) => {
  const overall = analysis.overall_analysis as any;
  const clinicalSummary = overall?.clinical_summary;
  const differentialDiagnoses = overall?.differential_diagnoses || [];
  const primaryDiagnosis = overall?.primary_diagnosis;

  // Fallback values if clinical_summary is not available (older analyses)
  const oneLineDiagnosis = clinicalSummary?.one_line_diagnosis || 
    primaryDiagnosis?.name || 
    "Hair Analysis Complete";
  
  const keyObservation = clinicalSummary?.key_observation || 
    (Array.isArray(overall?.primary_concerns) && overall.primary_concerns[0]) ||
    "Analysis completed successfully";
  
  const immediateConcern = clinicalSummary?.immediate_concern ||
    (primaryDiagnosis?.rationale) ||
    "Review recommended treatments";
  
  const prognosisOutlook = clinicalSummary?.prognosis_outlook || "guarded";

  const getPrognosisConfig = (prognosis: string) => {
    switch (prognosis.toLowerCase()) {
      case 'favorable':
        return { 
          color: 'bg-scoring-good text-white', 
          icon: CheckCircle2,
          label: 'Favorable Prognosis'
        };
      case 'guarded':
        return { 
          color: 'bg-scoring-average text-white', 
          icon: Eye,
          label: 'Guarded Prognosis'
        };
      case 'concerning':
        return { 
          color: 'bg-scoring-poor text-white', 
          icon: AlertCircle,
          label: 'Concerning Prognosis'
        };
      default:
        return { 
          color: 'bg-muted text-foreground', 
          icon: Eye,
          label: 'Prognosis Pending'
        };
    }
  };

  const prognosisConfig = getPrognosisConfig(prognosisOutlook);
  const PrognosisIcon = prognosisConfig.icon;

  return (
    <Card className="border shadow-md overflow-hidden">
      <CardHeader className="pb-3 bg-gradient-to-r from-muted/50 to-background">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg font-semibold">Clinical Summary</CardTitle>
          </div>
          <Badge className={`${prognosisConfig.color} flex items-center gap-1`}>
            <PrognosisIcon className="h-3 w-3" />
            {prognosisConfig.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {/* One-Line Diagnosis */}
        <div className="bg-muted/30 rounded-lg p-4 border border-border">
          <p className="text-lg font-semibold text-foreground leading-tight">
            {oneLineDiagnosis}
          </p>
        </div>

        {/* Key Findings Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Key Observation */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
            <Eye className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400 uppercase tracking-wide mb-1">
                Key Observation
              </p>
              <p className="text-sm text-foreground">{keyObservation}</p>
            </div>
          </div>

          {/* Immediate Concern */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-1">
                Immediate Concern
              </p>
              <p className="text-sm text-foreground">{immediateConcern}</p>
            </div>
          </div>
        </div>

        {/* Differential Diagnoses */}
        {differentialDiagnoses.length > 0 && (
          <div className="pt-3 border-t border-border">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">Differential Diagnoses</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {differentialDiagnoses.slice(0, 3).map((diff: any, index: number) => (
                <div 
                  key={index}
                  className="p-3 rounded-lg bg-muted/50 border border-border hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-foreground truncate pr-2">
                      {diff.name}
                    </span>
                    <Badge variant="outline" className="text-xs flex-shrink-0">
                      {diff.confidence_percent}%
                    </Badge>
                  </div>
                  {diff.key_distinguishing_feature && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {diff.key_distinguishing_feature}
                    </p>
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
