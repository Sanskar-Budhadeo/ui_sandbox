/**
 * BiopsyRecommendationAlert Component
 * 
 * Displays biopsy recommendation with urgency level, type suggestion,
 * and the clinical criteria that triggered the recommendation.
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  AlertTriangle, 
  AlertCircle, 
  Clock, 
  CheckCircle2, 
  Microscope,
  FileText,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { BIOPSY_CRITERIA, calculateBiopsyRecommendation } from '@/constants/clinical-terminology';

export interface BiopsyAlertData {
  recommended: boolean;
  urgency: 'routine' | 'priority' | 'urgent';
  biopsyType: 'shave' | 'punch' | 'excisional';
  rationale: string;
  criteriaTriggered: string[];
  aiConfidence?: number;
  abcdeScore?: number;
}

interface BiopsyRecommendationAlertProps {
  data: BiopsyAlertData;
  onRequestBiopsy?: () => void;
  showDetails?: boolean;
}

const getUrgencyConfig = (urgency: string) => {
  const configs = {
    urgent: {
      icon: AlertTriangle,
      color: 'bg-scoring-critical',
      textColor: 'text-scoring-critical',
      borderColor: 'border-scoring-critical',
      bgLight: 'bg-scoring-critical/10',
      label: 'Urgent',
      timeframe: 'Within 1-2 weeks'
    },
    priority: {
      icon: AlertCircle,
      color: 'bg-scoring-poor',
      textColor: 'text-scoring-poor',
      borderColor: 'border-scoring-poor',
      bgLight: 'bg-scoring-poor/10',
      label: 'Priority',
      timeframe: 'Within 2-4 weeks'
    },
    routine: {
      icon: Clock,
      color: 'bg-scoring-average',
      textColor: 'text-scoring-average',
      borderColor: 'border-scoring-average',
      bgLight: 'bg-scoring-average/10',
      label: 'Routine',
      timeframe: 'Within 4-6 weeks'
    }
  };
  return configs[urgency as keyof typeof configs] || configs.routine;
};

const getBiopsyTypeInfo = (type: string) => {
  const info = {
    excisional: {
      label: 'Excisional Biopsy',
      description: 'Complete removal of the lesion with margins',
      indication: 'Recommended for suspected melanoma or when complete removal is desired'
    },
    punch: {
      label: 'Punch Biopsy',
      description: '3-6mm cylindrical sample through full skin thickness',
      indication: 'Best for deep lesions, inflammatory conditions, or when depth is needed'
    },
    shave: {
      label: 'Shave Biopsy',
      description: 'Superficial removal of raised portions',
      indication: 'Suitable for superficial lesions with low suspicion'
    }
  };
  return info[type as keyof typeof info] || info.punch;
};

const getCriterionLabel = (criterionId: string): string => {
  const criterion = BIOPSY_CRITERIA.triggers.find(t => t.id === criterionId);
  return criterion?.label || criterionId;
};

export const BiopsyRecommendationAlert: React.FC<BiopsyRecommendationAlertProps> = ({
  data,
  onRequestBiopsy,
  showDetails = true
}) => {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const urgencyConfig = getUrgencyConfig(data.urgency);
  const biopsyTypeInfo = getBiopsyTypeInfo(data.biopsyType);
  const UrgencyIcon = urgencyConfig.icon;

  if (!data.recommended) {
    return (
      <Card className="border-scoring-excellent/30 bg-scoring-excellent/5">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-scoring-excellent/20">
              <CheckCircle2 className="w-5 h-5 text-scoring-excellent" />
            </div>
            <div>
              <div className="font-medium text-sm">Biopsy Not Indicated</div>
              <div className="text-xs text-muted-foreground">
                Current findings do not meet criteria for tissue sampling
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`${urgencyConfig.borderColor} border-2 ${urgencyConfig.bgLight}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <div className={`p-2 rounded-full ${urgencyConfig.color}`}>
              <Microscope className="w-4 h-4 text-white" />
            </div>
            Biopsy Recommended
          </CardTitle>
          <Badge className={`${urgencyConfig.color} text-white`}>
            {urgencyConfig.label} - {urgencyConfig.timeframe}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Main Recommendation */}
        <div className="flex items-start gap-3 p-3 bg-background/80 rounded-lg border border-border">
          <UrgencyIcon className={`w-5 h-5 ${urgencyConfig.textColor} flex-shrink-0 mt-0.5`} />
          <div className="flex-1">
            <div className="font-medium text-sm">{biopsyTypeInfo.label}</div>
            <div className="text-xs text-muted-foreground mt-1">{data.rationale}</div>
          </div>
        </div>

        {/* Scores Summary */}
        {(data.abcdeScore !== undefined || data.aiConfidence !== undefined) && (
          <div className="flex flex-wrap gap-2">
            {data.abcdeScore !== undefined && (
              <Badge variant="outline" className={data.abcdeScore >= 3 ? urgencyConfig.textColor : ''}>
                ABCDE: {data.abcdeScore}/5
              </Badge>
            )}
            {data.aiConfidence !== undefined && (
              <Badge variant="outline" className={data.aiConfidence < 70 ? urgencyConfig.textColor : ''}>
                AI Confidence: {data.aiConfidence}%
              </Badge>
            )}
          </div>
        )}

        {/* Triggered Criteria */}
        {showDetails && data.criteriaTriggered.length > 0 && (
          <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between">
                <span className="text-sm flex items-center gap-1">
                  <FileText className="w-3 h-3" />
                  {data.criteriaTriggered.length} Criteria Triggered
                </span>
                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2">
              <div className="space-y-2 p-3 bg-muted/50 rounded-lg">
                {data.criteriaTriggered.map((criterionId, index) => (
                  <div key={index} className="flex items-center gap-2 text-xs">
                    <AlertCircle className={`w-3 h-3 ${urgencyConfig.textColor}`} />
                    <span>{getCriterionLabel(criterionId)}</span>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Biopsy Type Details */}
        <div className="p-3 border border-border rounded-lg bg-background/50">
          <div className="text-xs font-medium text-muted-foreground mb-1">Recommended Technique</div>
          <div className="text-sm font-medium">{biopsyTypeInfo.label}</div>
          <div className="text-xs text-muted-foreground mt-1">{biopsyTypeInfo.indication}</div>
        </div>

        {/* Action Button */}
        {onRequestBiopsy && (
          <Button 
            onClick={onRequestBiopsy} 
            className={`w-full ${urgencyConfig.color} hover:opacity-90`}
          >
            <Microscope className="w-4 h-4 mr-2" />
            Schedule {biopsyTypeInfo.label}
          </Button>
        )}

        {/* Disclaimer */}
        <div className="text-[10px] text-muted-foreground text-center pt-2 border-t border-border">
          AI recommendation - Clinical judgment should guide final decision
        </div>
      </CardContent>
    </Card>
  );
};
