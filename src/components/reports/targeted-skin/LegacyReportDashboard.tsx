import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GaugeScore } from '@/components/reports/GaugeScore';
import { 
  LegacyReportData, 
  severityToScore, 
  calculateRiskComposite 
} from '@/utils/legacySkinReportParser';
import { 
  AlertCircle, 
  Clock, 
  CheckCircle2,
  AlertTriangle,
  Skull,
  Bug,
  TrendingUp
} from 'lucide-react';

interface LegacyReportDashboardProps {
  data: LegacyReportData;
}

// Risk badge component
const RiskBadge: React.FC<{ label: string; level: string }> = ({ label, level }) => {
  const getConfig = (lvl: string) => {
    switch (lvl.toLowerCase()) {
      case 'minimal': return { bg: 'bg-scoring-excellent/10', text: 'text-scoring-excellent', border: 'border-scoring-excellent/30' };
      case 'low': return { bg: 'bg-scoring-good/10', text: 'text-scoring-good', border: 'border-scoring-good/30' };
      case 'moderate': return { bg: 'bg-scoring-average/10', text: 'text-scoring-average', border: 'border-scoring-average/30' };
      case 'high': case 'rapid': return { bg: 'bg-scoring-poor/10', text: 'text-scoring-poor', border: 'border-scoring-poor/30' };
      case 'stable': return { bg: 'bg-scoring-excellent/10', text: 'text-scoring-excellent', border: 'border-scoring-excellent/30' };
      case 'slow': return { bg: 'bg-scoring-good/10', text: 'text-scoring-good', border: 'border-scoring-good/30' };
      default: return { bg: 'bg-muted', text: 'text-muted-foreground', border: 'border-border' };
    }
  };
  
  const config = getConfig(level);
  
  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${config.bg} ${config.border}`}>
      <span className="text-xs text-muted-foreground">{label}:</span>
      <span className={`text-xs font-semibold uppercase ${config.text}`}>{level}</span>
    </div>
  );
};

export const LegacyReportDashboard: React.FC<LegacyReportDashboardProps> = ({ data }) => {
  const { primaryDiagnosis, severity, risks, differentialDiagnoses } = data;
  
  // Calculate scores
  const diagnosticConfidence = primaryDiagnosis.confidencePercent;
  const severityScore = severityToScore[severity.overall] || 50;
  const riskComposite = calculateRiskComposite(risks);
  
  // Determine action badge
  const getActionConfig = () => {
    const urgency = severity.urgencyLevel.toLowerCase();
    const triage = severity.triageCategory.toLowerCase();
    
    if (urgency.includes('immediate') || triage.includes('immediate')) {
      return { label: 'Immediate', color: 'bg-scoring-critical text-white', icon: AlertCircle };
    }
    if (urgency.includes('urgent') || triage.includes('urgent') || triage.includes('48')) {
      return { label: 'Urgent', color: 'bg-scoring-poor text-white', icon: Clock };
    }
    if (triage.includes('routine')) {
      return { label: 'Routine', color: 'bg-scoring-good text-white', icon: CheckCircle2 };
    }
    return { label: 'Monitor', color: 'bg-muted text-foreground', icon: TrendingUp };
  };
  
  const actionConfig = getActionConfig();
  const ActionIcon = actionConfig.icon;

  return (
    <Card className="border border-category-skin/30 shadow-sm overflow-hidden">
      {/* Row 1: Gauges + Primary Diagnosis */}
      <div className="flex flex-col lg:flex-row gap-6 p-5 bg-gradient-to-r from-category-skin/5 to-transparent">
        {/* Left: 3 Gauges */}
        <div className="flex gap-4 justify-center lg:justify-start flex-shrink-0">
          <GaugeScore
            score={diagnosticConfidence}
            label="Confidence"
            category="skin"
            size="md"
          />
          <GaugeScore
            score={severityScore}
            label="Severity"
            category="skin"
            size="md"
          />
          <GaugeScore
            score={riskComposite}
            label="Risk"
            category="skin"
            size="md"
          />
        </div>
        
        {/* Right: Diagnosis Info */}
        <div className="flex-1 flex flex-col justify-center text-center lg:text-left">
          <h2 className="text-lg lg:text-xl font-bold text-foreground mb-2">
            {primaryDiagnosis.name}
          </h2>
          <div className="flex flex-wrap items-center gap-2 justify-center lg:justify-start">
            {primaryDiagnosis.icd10Code !== 'N/A' && (
              <Badge variant="outline" className="font-mono text-xs">
                {primaryDiagnosis.icd10Code}
              </Badge>
            )}
            <Badge className={`${actionConfig.color} text-xs`}>
              <ActionIcon className="w-3 h-3 mr-1" />
              {actionConfig.label}
            </Badge>
          </div>
        </div>
      </div>
      
      {/* Row 2: Risks + Differentials */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 border-t bg-muted/20">
        {/* Risk Badges */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Risk Assessment</span>
          <div className="flex flex-wrap gap-2">
            <RiskBadge label="Malignancy" level={risks.malignancy} />
            <RiskBadge label="Infection" level={risks.infection} />
            <RiskBadge label="Progression" level={risks.progression} />
          </div>
        </div>
        
        {/* Differential Diagnoses */}
        {differentialDiagnoses.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Differentials</span>
            <div className="flex flex-wrap gap-1.5">
              {differentialDiagnoses.slice(0, 4).map((dx, idx) => (
                <Badge 
                  key={idx} 
                  variant="secondary"
                  className="text-xs font-normal"
                >
                  {dx.name} <span className="ml-1 opacity-60">{dx.confidence}%</span>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};
