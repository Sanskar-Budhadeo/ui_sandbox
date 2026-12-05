import React from 'react';
import { GaugeScore } from '@/components/reports/GaugeScore';
import { Badge } from '@/components/ui/badge';
import { 
  Target, 
  TrendingUp, 
  Shield, 
  Camera,
  CheckCircle,
  AlertTriangle,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SkinScoreHeroProps {
  diagnosticConfidence?: number;
  severityScore?: number;
  riskCompositeScore?: number;
  imageQualityScore?: number;
  oneLineDiagnosis?: string;
  prognosis?: 'favorable' | 'guarded' | 'concerning';
  actionRequired?: 'immediate' | 'urgent' | 'routine' | 'monitor';
  differentialDiagnoses?: Array<{
    name: string;
    confidence_percent: number;
    key_differentiator?: string;
  }>;
  className?: string;
}

export const SkinScoreHero: React.FC<SkinScoreHeroProps> = ({
  diagnosticConfidence = 0,
  severityScore = 0,
  riskCompositeScore = 0,
  imageQualityScore = 0,
  oneLineDiagnosis,
  prognosis = 'favorable',
  actionRequired = 'routine',
  differentialDiagnoses = [],
  className
}) => {
  const getPrognosisConfig = (prog: string) => {
    switch (prog) {
      case 'favorable':
        return { 
          color: 'bg-scoring-excellent text-white', 
          icon: CheckCircle,
          label: 'Favorable Prognosis'
        };
      case 'guarded':
        return { 
          color: 'bg-scoring-average text-white', 
          icon: AlertTriangle,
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
          icon: Target,
          label: 'Assessment Pending'
        };
    }
  };

  const getActionConfig = (action: string) => {
    switch (action) {
      case 'immediate':
        return { color: 'bg-scoring-critical text-white', label: 'Immediate Action' };
      case 'urgent':
        return { color: 'bg-scoring-poor text-white', label: 'Urgent' };
      case 'routine':
        return { color: 'bg-scoring-good text-white', label: 'Routine' };
      case 'monitor':
        return { color: 'bg-scoring-excellent text-white', label: 'Monitor Only' };
      default:
        return { color: 'bg-muted text-foreground', label: 'Pending' };
    }
  };

  const prognosisConfig = getPrognosisConfig(prognosis);
  const actionConfig = getActionConfig(actionRequired);
  const PrognosisIcon = prognosisConfig.icon;

  return (
    <div className={cn('bg-white dark:bg-card rounded-xl shadow-lg border border-border overflow-hidden', className)}>
      {/* Score Gauges Row */}
      <div className="p-6 bg-gradient-to-r from-category-skin-light/30 to-background">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={diagnosticConfidence} 
              label="Diagnostic Confidence" 
              icon={<Target className="h-4 w-4" />}
              size="md"
              category="skin"
            />
          </div>
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={severityScore} 
              label="Severity" 
              icon={<TrendingUp className="h-4 w-4" />}
              size="md"
              category="skin"
            />
          </div>
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={riskCompositeScore} 
              label="Risk Score" 
              icon={<Shield className="h-4 w-4" />}
              size="md"
              category="skin"
            />
          </div>
          <div className="flex flex-col items-center">
            <GaugeScore 
              score={imageQualityScore} 
              label="Image Quality" 
              icon={<Camera className="h-4 w-4" />}
              size="md"
              category="skin"
            />
          </div>
        </div>
      </div>

      {/* Diagnosis & Prognosis Row */}
      <div className="px-6 py-4 border-t border-border bg-background">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          {/* One-line Diagnosis */}
          <div className="flex-1">
            <p className="text-lg md:text-xl font-bold text-foreground">
              {oneLineDiagnosis || 'Analysis pending...'}
            </p>
          </div>

          {/* Prognosis & Action Badges */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Badge className={cn(prognosisConfig.color, 'flex items-center gap-1.5 px-3 py-1.5')}>
              <PrognosisIcon className="h-3.5 w-3.5" />
              {prognosisConfig.label}
            </Badge>
            <Badge className={cn(actionConfig.color, 'px-3 py-1.5')}>
              {actionConfig.label}
            </Badge>
          </div>
        </div>

        {/* Differential Diagnosis Chips */}
        {differentialDiagnoses.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border/50">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2 font-semibold">
              Differential Diagnoses
            </p>
            <div className="flex flex-wrap gap-2">
              {differentialDiagnoses.slice(0, 3).map((diff, idx) => (
                <Badge 
                  key={idx} 
                  variant="outline" 
                  className="bg-muted/50 text-foreground border-border hover:bg-muted transition-colors"
                >
                  <span className="font-semibold text-category-skin mr-1.5">
                    {diff.confidence_percent}%
                  </span>
                  <span>{diff.name}</span>
                  {diff.key_differentiator && (
                    <span className="text-muted-foreground ml-1.5 text-xs">
                      • {diff.key_differentiator}
                    </span>
                  )}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
