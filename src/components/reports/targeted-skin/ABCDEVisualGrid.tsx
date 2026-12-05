import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Check, 
  X, 
  Minus,
  AlertTriangle,
  CheckCircle,
  Shield
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ABCDECriteria {
  asymmetry?: boolean;
  border_irregularity?: boolean;
  color_variegation?: boolean;
  diameter_over_6mm?: boolean;
  evolution_noted?: boolean | string;
  abcde_interpretation?: string;
}

interface ABCDEVisualGridProps {
  criteria?: ABCDECriteria;
  className?: string;
}

export const ABCDEVisualGrid: React.FC<ABCDEVisualGridProps> = ({
  criteria,
  className
}) => {
  if (!criteria) return null;

  const getCriterionStatus = (value?: boolean | string) => {
    if (typeof value === 'boolean') return value;
    if (value === 'changing' || value === 'unknown') return true;
    if (value === 'stable') return false;
    return null;
  };

  const items = [
    { 
      key: 'A', 
      label: 'Asymmetry', 
      present: getCriterionStatus(criteria.asymmetry),
      description: 'One half differs from the other'
    },
    { 
      key: 'B', 
      label: 'Border', 
      present: getCriterionStatus(criteria.border_irregularity),
      description: 'Irregular, ragged, or blurred edges'
    },
    { 
      key: 'C', 
      label: 'Color', 
      present: getCriterionStatus(criteria.color_variegation),
      description: 'Multiple colors or uneven distribution'
    },
    { 
      key: 'D', 
      label: 'Diameter', 
      present: getCriterionStatus(criteria.diameter_over_6mm),
      description: 'Larger than 6mm (pencil eraser)'
    },
    { 
      key: 'E', 
      label: 'Evolution', 
      present: getCriterionStatus(criteria.evolution_noted),
      description: 'Changing in size, shape, or color'
    },
  ];

  // Count concerning features
  const concerningCount = items.filter(item => item.present === true).length;

  const getRiskLevel = (count: number) => {
    if (count >= 3) return { 
      label: 'High Risk', 
      color: 'bg-scoring-poor text-white',
      borderColor: 'border-scoring-poor',
      icon: AlertTriangle 
    };
    if (count >= 2) return { 
      label: 'Moderate Risk', 
      color: 'bg-scoring-average text-white',
      borderColor: 'border-scoring-average',
      icon: AlertTriangle 
    };
    if (count >= 1) return { 
      label: 'Low Risk', 
      color: 'bg-scoring-good text-white',
      borderColor: 'border-scoring-good',
      icon: Shield 
    };
    return { 
      label: 'Minimal Risk', 
      color: 'bg-scoring-excellent text-white',
      borderColor: 'border-scoring-excellent',
      icon: CheckCircle 
    };
  };

  const riskLevel = getRiskLevel(concerningCount);
  const RiskIcon = riskLevel.icon;

  return (
    <Card className={cn('shadow-md', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span>ABCDE Melanoma Criteria</span>
          <Badge className={cn(riskLevel.color, 'flex items-center gap-1')}>
            <RiskIcon className="h-3.5 w-3.5" />
            {riskLevel.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        {/* Visual Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 mb-4">
          {items.map((item) => (
            <div 
              key={item.key}
              className={cn(
                'flex flex-col items-center p-3 rounded-lg border-2 transition-colors',
                item.present === true 
                  ? 'bg-scoring-poor/10 border-scoring-poor' 
                  : item.present === false 
                    ? 'bg-scoring-excellent/10 border-scoring-excellent'
                    : 'bg-muted border-border'
              )}
            >
              {/* Letter */}
              <span className={cn(
                'text-2xl font-bold mb-1',
                item.present === true 
                  ? 'text-scoring-poor' 
                  : item.present === false 
                    ? 'text-scoring-excellent'
                    : 'text-muted-foreground'
              )}>
                {item.key}
              </span>

              {/* Status Icon */}
              <div className={cn(
                'w-6 h-6 rounded-full flex items-center justify-center',
                item.present === true 
                  ? 'bg-scoring-poor text-white' 
                  : item.present === false 
                    ? 'bg-scoring-excellent text-white'
                    : 'bg-muted-foreground text-white'
              )}>
                {item.present === true && <X className="h-4 w-4" />}
                {item.present === false && <Check className="h-4 w-4" />}
                {item.present === null && <Minus className="h-4 w-4" />}
              </div>

              {/* Label */}
              <span className="text-[10px] text-muted-foreground mt-1 text-center">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        {/* Interpretation */}
        {criteria.abcde_interpretation && (
          <div className={cn(
            'p-3 rounded-lg border text-sm',
            riskLevel.borderColor,
            concerningCount >= 2 ? 'bg-scoring-poor/5' : 'bg-muted/30'
          )}>
            <p className="text-foreground">{criteria.abcde_interpretation}</p>
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 mt-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-scoring-poor" />
            <span>Present</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-scoring-excellent" />
            <span>Absent</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-muted-foreground" />
            <span>N/A</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
