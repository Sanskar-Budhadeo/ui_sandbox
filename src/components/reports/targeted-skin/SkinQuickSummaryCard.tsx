import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Eye, 
  AlertTriangle, 
  CheckCircle, 
  AlertCircle,
  Sun,
  Palette
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SkinQuickSummaryCardProps {
  oneLineDiagnosis?: string;
  keyFinding?: string;
  prognosis?: 'favorable' | 'guarded' | 'concerning';
  actionRequired?: 'immediate' | 'urgent' | 'routine' | 'monitor';
  differentialDiagnoses?: Array<{
    name: string;
    confidence_percent: number;
    key_differentiator?: string;
  }>;
  skinTypeConsiderations?: {
    fitzpatrick_type_estimated?: string;
    pih_risk?: 'low' | 'moderate' | 'high';
    keloid_propensity?: 'low' | 'moderate' | 'high';
    sun_sensitivity_notes?: string;
  };
  className?: string;
}

export const SkinQuickSummaryCard: React.FC<SkinQuickSummaryCardProps> = ({
  oneLineDiagnosis,
  keyFinding,
  prognosis = 'favorable',
  actionRequired = 'routine',
  differentialDiagnoses = [],
  skinTypeConsiderations,
  className
}) => {
  const getPrognosisConfig = (prog: string) => {
    switch (prog) {
      case 'favorable':
        return { 
          bgColor: 'bg-scoring-excellent/10 border-scoring-excellent/30', 
          textColor: 'text-scoring-excellent',
          icon: CheckCircle,
          label: 'Favorable'
        };
      case 'guarded':
        return { 
          bgColor: 'bg-scoring-average/10 border-scoring-average/30', 
          textColor: 'text-scoring-average',
          icon: AlertTriangle,
          label: 'Guarded'
        };
      case 'concerning':
        return { 
          bgColor: 'bg-scoring-poor/10 border-scoring-poor/30', 
          textColor: 'text-scoring-poor',
          icon: AlertCircle,
          label: 'Concerning'
        };
      default:
        return { 
          bgColor: 'bg-muted border-border', 
          textColor: 'text-muted-foreground',
          icon: Eye,
          label: 'Pending'
        };
    }
  };

  const getRiskBadgeColor = (risk?: string) => {
    switch (risk) {
      case 'high': return 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30';
      case 'moderate': return 'bg-scoring-average/10 text-scoring-average border-scoring-average/30';
      case 'low': return 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const prognosisConfig = getPrognosisConfig(prognosis);
  const PrognosisIcon = prognosisConfig.icon;

  return (
    <Card className={cn('shadow-md', className)}>
      <CardContent className="p-5 space-y-4">
        {/* Diagnosis Header */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-bold text-foreground leading-tight">
              {oneLineDiagnosis || 'Diagnosis pending...'}
            </h3>
            <Badge className={cn('flex items-center gap-1 shrink-0', prognosisConfig.bgColor, prognosisConfig.textColor, 'border')}>
              <PrognosisIcon className="h-3.5 w-3.5" />
              {prognosisConfig.label}
            </Badge>
          </div>
        </div>

        {/* Key Finding */}
        {keyFinding && (
          <div className={cn('p-3 rounded-lg border', prognosisConfig.bgColor)}>
            <div className="flex items-start gap-2">
              <Eye className={cn('h-4 w-4 mt-0.5 shrink-0', prognosisConfig.textColor)} />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                  Key Finding
                </p>
                <p className="text-sm font-medium text-foreground">{keyFinding}</p>
              </div>
            </div>
          </div>
        )}

        {/* Differential Diagnoses */}
        {differentialDiagnoses.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Consider Also
            </p>
            <div className="flex flex-wrap gap-2">
              {differentialDiagnoses.slice(0, 3).map((diff, idx) => (
                <Badge 
                  key={idx} 
                  variant="outline" 
                  className="bg-background hover:bg-muted transition-colors"
                >
                  <span className="font-bold text-category-skin mr-1">
                    {diff.confidence_percent}%
                  </span>
                  <span className="text-foreground">{diff.name}</span>
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Indian Skin Type Considerations */}
        {skinTypeConsiderations && (
          <div className="pt-3 border-t border-border space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5" />
              Skin Type Considerations
            </p>
            <div className="flex flex-wrap gap-2">
              {skinTypeConsiderations.fitzpatrick_type_estimated && (
                <Badge variant="outline" className="bg-muted/50">
                  Fitzpatrick {skinTypeConsiderations.fitzpatrick_type_estimated}
                </Badge>
              )}
              {skinTypeConsiderations.pih_risk && (
                <Badge variant="outline" className={getRiskBadgeColor(skinTypeConsiderations.pih_risk)}>
                  PIH Risk: {skinTypeConsiderations.pih_risk}
                </Badge>
              )}
              {skinTypeConsiderations.keloid_propensity && (
                <Badge variant="outline" className={getRiskBadgeColor(skinTypeConsiderations.keloid_propensity)}>
                  Keloid: {skinTypeConsiderations.keloid_propensity}
                </Badge>
              )}
            </div>
            {skinTypeConsiderations.sun_sensitivity_notes && (
              <div className="flex items-start gap-2 mt-2 p-2 bg-amber-50 dark:bg-amber-950/20 rounded border border-amber-200 dark:border-amber-800">
                <Sun className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  {skinTypeConsiderations.sun_sensitivity_notes}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
