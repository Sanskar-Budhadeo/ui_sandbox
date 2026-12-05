import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  RefreshCw, 
  Sparkles, 
  Loader2,
  Brain
} from 'lucide-react';
import { HealthInsight } from '@/hooks/useCrossAnalysisInsights';
import { MobileCard } from '@/components/ui/mobile-card';

interface MobileHealthOverviewProps {
  insights: HealthInsight[];
  isInsightsLoading: boolean;
  isGenerating: boolean;
  onRegenerate: () => void;
}

export const MobileHealthOverview: React.FC<MobileHealthOverviewProps> = ({
  insights,
  isInsightsLoading,
  isGenerating,
  onRegenerate
}) => {
  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'connection':
        return <Brain className="h-3 w-3 text-scoring-excellent" />;
      case 'warning':
        return <Sparkles className="h-3 w-3 text-scoring-average" />;
      case 'recommendation':
        return <Sparkles className="h-3 w-3 text-category-cosmetic" />;
      default:
        return <Sparkles className="h-3 w-3 text-foreground" />;
    }
  };

  const getCategoryBadgeStyle = (category: string) => {
    switch (category.toLowerCase()) {
      case 'skin': return "bg-category-skin text-white text-[10px] px-1.5 py-0.5";
      case 'hair': return "bg-category-hair text-white text-[10px] px-1.5 py-0.5";
      case 'medicine': return "bg-category-medicine text-white text-[10px] px-1.5 py-0.5";
      case 'cosmetic': return "bg-category-cosmetic text-white text-[10px] px-1.5 py-0.5";
      default: return "bg-muted text-foreground text-[10px] px-1.5 py-0.5";
    }
  };

  // Get the most relevant insight (first one)
  const topInsight = insights && insights.length > 0 ? insights[0] : null;

  return (
    <MobileCard className="p-3">
      {/* Compact Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center">
            <Brain className="h-3.5 w-3.5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">AI Insight</h3>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRegenerate}
          disabled={isGenerating}
          className="text-primary hover:bg-muted h-7 w-7 p-0 rounded-lg"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Content */}
      {isInsightsLoading ? (
        <div className="flex items-center gap-2 py-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span className="text-xs text-muted-foreground">Analyzing...</span>
        </div>
      ) : topInsight ? (
        <div className="bg-muted/50 rounded-lg p-2 border border-border">
          <div className="flex items-start gap-2">
            <div className="p-1 rounded-md bg-muted mt-0.5 flex-shrink-0">
              {getInsightIcon(topInsight.type)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1 mb-0.5">
                {topInsight.relatedCategories && topInsight.relatedCategories.length > 0 && (
                  <Badge className={getCategoryBadgeStyle(topInsight.relatedCategories[0])}>
                    {topInsight.relatedCategories[0]}
                  </Badge>
                )}
              </div>
              <h4 className="font-medium text-foreground text-xs mb-0.5">
                {topInsight.title}
              </h4>
              <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                {topInsight.description}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center py-3">
          <p className="text-xs text-muted-foreground mb-2">No insights yet</p>
          <Button
            variant="outline"
            size="sm"
            onClick={onRegenerate}
            disabled={isGenerating}
            className="h-7 text-xs"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <RefreshCw className="h-3 w-3 mr-1" />
                Generate
              </>
            )}
          </Button>
        </div>
      )}
    </MobileCard>
  );
};
