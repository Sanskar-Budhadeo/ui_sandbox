import React from 'react';
import { AlertTriangle, TrendingDown, Droplets, Sun, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Concern {
  concern: string;
  severity: number;
  explanation?: string;
}

interface ConsumerConcernsListProps {
  concerns: Concern[];
  maxItems?: number;
  variant?: 'hair' | 'skin';
}

const getConcernIcon = (concern: string, variant: string) => {
  const c = concern.toLowerCase();
  
  if (variant === 'hair') {
    if (c.includes('damage') || c.includes('breakage')) return <TrendingDown className="w-4 h-4" />;
    if (c.includes('scalp') || c.includes('dandruff')) return <AlertTriangle className="w-4 h-4" />;
    if (c.includes('dry') || c.includes('hydrat')) return <Droplets className="w-4 h-4" />;
  } else {
    if (c.includes('dehydrat') || c.includes('dry') || c.includes('hydrat')) return <Droplets className="w-4 h-4" />;
    if (c.includes('sun') || c.includes('pigment') || c.includes('dark spot')) return <Sun className="w-4 h-4" />;
    if (c.includes('aging') || c.includes('wrinkle') || c.includes('fine line')) return <Sparkles className="w-4 h-4" />;
  }
  
  return <AlertTriangle className="w-4 h-4" />;
};

const getSeverityConfig = (severity: number) => {
  if (severity >= 7) return { 
    label: 'High', 
    color: 'bg-scoring-poor/15 text-scoring-poor border-scoring-poor/30',
    barColor: 'bg-scoring-poor'
  };
  if (severity >= 4) return { 
    label: 'Moderate', 
    color: 'bg-scoring-average/15 text-scoring-average border-scoring-average/30',
    barColor: 'bg-scoring-average'
  };
  return { 
    label: 'Mild', 
    color: 'bg-scoring-good/15 text-scoring-good border-scoring-good/30',
    barColor: 'bg-scoring-good'
  };
};

const formatConcernName = (concern: string): string => {
  return concern
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export const ConsumerConcernsList: React.FC<ConsumerConcernsListProps> = ({
  concerns,
  maxItems = 4,
  variant = 'skin'
}) => {
  const sortedConcerns = [...concerns]
    .sort((a, b) => b.severity - a.severity)
    .slice(0, maxItems);

  if (sortedConcerns.length === 0) {
    return (
      <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
        <h3 className="text-base font-semibold text-foreground mb-3">
          🎉 No Major Concerns
        </h3>
        <p className="text-sm text-muted-foreground">
          Great news! Your {variant === 'hair' ? 'hair' : 'skin'} is looking healthy with no significant concerns detected.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
      <h3 className="text-base font-semibold text-foreground mb-4">
        ⚡ Top Concerns
      </h3>
      
      <div className="space-y-3">
        {sortedConcerns.map((concern, index) => {
          const config = getSeverityConfig(concern.severity);
          
          return (
            <div 
              key={index}
              className="p-3 bg-muted/50 rounded-lg border border-border"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <span className={config.color.split(' ')[1]}>
                    {getConcernIcon(concern.concern, variant)}
                  </span>
                  <span className="font-medium text-foreground text-sm">
                    {formatConcernName(concern.concern)}
                  </span>
                </div>
                <Badge className={`${config.color} text-xs px-2 py-0.5`}>
                  {config.label}
                </Badge>
              </div>
              
              {/* Severity bar */}
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`h-full ${config.barColor} rounded-full transition-all`}
                  style={{ width: `${Math.min(concern.severity * 10, 100)}%` }}
                />
              </div>
              
              {concern.explanation && (
                <p className="text-xs text-muted-foreground mt-2">
                  {concern.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
