import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle, Info, ArrowRight, AlertTriangle, Star, Link2, TrendingUp, RefreshCw, Sparkles, Lightbulb, Shield } from "lucide-react";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { HealthInsight, CrossAnalysisEffect } from "@/hooks/useCrossAnalysisInsights";

interface CrossAnalysisInsightsProps {
  insights: HealthInsight[];
  onRegenerate?: () => void;
  isRegenerating?: boolean;
}

export const CrossAnalysisInsights = ({ insights, onRegenerate, isRegenerating = false }: CrossAnalysisInsightsProps) => {
  // Get icon by type with semantic colors
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'connection': return <Link2 className="h-4 w-4 text-scoring-excellent" />;
      case 'warning': return <Shield className="h-4 w-4 text-scoring-average" />;
      case 'recommendation': return <Lightbulb className="h-4 w-4 text-category-cosmetic" />;
      default: return <Info className="h-4 w-4 text-foreground" />;
    }
  };

  // Get category badge style with semantic colors
  const getCategoryBadgeStyle = (category: string) => {
    switch (category.toLowerCase()) {
      case 'skin': return "bg-category-skin text-white border-category-skin shadow-sm";
      case 'hair': return "bg-category-hair text-white border-category-hair shadow-sm";
      case 'medicine': return "bg-category-medicine text-white border-category-medicine shadow-sm";
      case 'cosmetic': return "bg-category-cosmetic text-white border-category-cosmetic shadow-sm";
      default: return "bg-muted text-foreground border-border shadow-sm";
    }
  };

  // Get category icon
  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'skin': return '🧴';
      case 'hair': return '💇';
      case 'medicine': return '💊';
      case 'cosmetic': return '💄';
      default: return '🔬';
    }
  };

  // Get effect badge style with semantic colors
  const getEffectBadgeStyle = (category: 'positive' | 'negative' | 'neutral') => {
    switch (category) {
      case 'positive': return "bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30";
      case 'negative': return "bg-scoring-critical/10 text-scoring-critical border-scoring-critical/30";
      case 'neutral': return "bg-muted text-foreground border-border";
      default: return "bg-muted text-foreground border-border";
    }
  };

  // Get insight card background based on type with semantic colors
  const getInsightCardStyle = (type: string) => {
    switch (type) {
      case 'warning': return 'border-scoring-average/30 bg-gradient-to-r from-scoring-average/5 to-scoring-average/10';
      case 'recommendation': return 'border-category-cosmetic/30 bg-gradient-to-r from-category-cosmetic/5 to-category-cosmetic/10';
      case 'connection': return 'border-scoring-excellent/30 bg-gradient-to-r from-scoring-excellent/5 to-scoring-excellent/10';
      default: return 'border-border bg-card';
    }
  };

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };
  
  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0 }
  };

  // Sort insights by type and number of related categories
  const sortedInsights = [...insights].sort((a, b) => {
    const typeOrder = { 'warning': 0, 'connection': 1, 'recommendation': 2, 'info': 3 };
    const aOrder = typeOrder[a.type as keyof typeof typeOrder];
    const bOrder = typeOrder[b.type as keyof typeof typeOrder];
    
    if (aOrder !== bOrder) return aOrder - bOrder;
    // Secondary sort by number of categories (more connections first)
    return b.relatedCategories.length - a.relatedCategories.length;
  });

  // Function to render confidence indicator (mobile optimized)
  const renderConfidenceIndicator = (confidence?: number) => {
    if (confidence === undefined) return null;
    
    const confidencePercent = Math.round(confidence * 100);
    
    return (
      <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-muted/30 to-muted/10 rounded-xl border-2 border-border/50 shadow-sm">
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-amber-100 to-amber-50 border border-amber-200/50">
            <Star className="h-3.5 w-3.5 text-amber-600" />
          </div>
          <span className="text-sm font-bold text-foreground">Confidence</span>
        </div>
        <div className="flex-1 min-w-[80px]">
          <Progress 
            value={confidencePercent} 
            className="h-2.5 bg-muted/50"
            indicatorClassName={cn(
              "transition-all duration-300",
              confidencePercent > 80 ? "bg-gradient-to-r from-scoring-excellent to-scoring-good" : 
              confidencePercent > 60 ? "bg-gradient-to-r from-category-cosmetic to-primary" : 
              confidencePercent > 40 ? "bg-gradient-to-r from-scoring-average to-scoring-average" : 
              "bg-gradient-to-r from-scoring-critical to-scoring-poor"
            )}
          />
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-sm font-black text-foreground">{confidencePercent}%</span>
          <div className={cn(
            "w-2 h-2 rounded-full shadow-sm",
            confidencePercent > 80 && "bg-scoring-excellent",
            confidencePercent > 60 && confidencePercent <= 80 && "bg-category-cosmetic",
            confidencePercent > 40 && confidencePercent <= 60 && "bg-scoring-average",
            confidencePercent <= 40 && "bg-scoring-critical"
          )}></div>
        </div>
      </div>
    );
  };

  // Function to render mobile-optimized category flow
  const renderMobileCategoryFlow = (categories: string[]) => {
    if (categories.length <= 1) return null;

    return (
      <div className="flex items-center gap-2 p-4 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent rounded-xl border-2 border-primary/20 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          {categories.map((category, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Badge className={cn(
                getCategoryBadgeStyle(category),
                "text-xs font-bold px-3 py-1.5 shadow-md transition-all hover:scale-105"
              )}>
                <span className="mr-1.5 text-sm">{getCategoryIcon(category)}</span>
                {category}
              </Badge>
              {i < categories.length - 1 && (
                <ArrowRight className="w-4 h-4 text-primary/70 flex-shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Function to render mobile-optimized effects
  const renderMobileEffects = (effects: CrossAnalysisEffect[]) => {
    if (!effects || effects.length === 0) return null;

    return (
      <div className="mt-4 p-4 bg-gradient-to-br from-muted/20 via-muted/10 to-transparent rounded-xl border-2 border-border/50 shadow-sm">
        <div className="text-sm font-black text-foreground mb-3 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-gradient-to-r from-primary to-primary/70 shadow-sm"></div>
          Key Effects
        </div>
        <div className="grid gap-2">
          {effects.map((effect, i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-card/80 backdrop-blur-sm rounded-lg border-2 border-border/30 hover:border-primary/30 transition-all group hover:shadow-md">
              <span className="font-semibold text-foreground flex-1 mr-3 group-hover:text-primary transition-colors">
                {effect.ingredient}
              </span>
              <Badge className={cn(
                getEffectBadgeStyle(effect.category),
                "text-xs font-bold px-3 py-1.5 flex-shrink-0 shadow-sm"
              )}>
                {effect.category === 'positive' ? '✓ Beneficial' : 
                 effect.category === 'negative' ? '⚠ Caution' : 
                 '○ Neutral'}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {insights.length > 0 ? (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="w-full"
        >
          <Card className="overflow-hidden border-2 border-primary/10 rounded-3xl bg-gradient-to-br from-card via-card/95 to-primary/5 shadow-xl hover:shadow-2xl transition-all duration-300">
            <CardHeader className="relative overflow-hidden bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-primary/10 pb-5">
              {/* Decorative background pattern */}
              <div className="absolute inset-0 opacity-5">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--primary))_1px,transparent_1px)] bg-[size:24px_24px]"></div>
              </div>
              
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 flex-1">
                  <div className="relative">
                    <div className="absolute inset-0 bg-primary/20 rounded-2xl blur-xl"></div>
                    <div className="relative p-3.5 rounded-2xl bg-gradient-to-br from-primary/30 via-primary/20 to-primary/10 border-2 border-primary/30 shadow-xl backdrop-blur-sm">
                      <Sparkles className="h-7 w-7 text-primary" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-2xl font-black text-foreground mb-2 tracking-tight">AI Health Insights</CardTitle>
                    <CardDescription className="text-sm text-muted-foreground flex items-center gap-2 font-medium">
                      <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-lg shadow-primary/50"></div>
                      Personalized cross-category health recommendations
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                  <Badge variant="outline" className="text-xs font-bold bg-gradient-to-r from-primary/10 to-primary/5 border-primary/30 text-primary px-4 py-2 rounded-full shadow-sm">
                    {insights.length} {insights.length === 1 ? 'Insight' : 'Insights'}
                  </Badge>
                  {onRegenerate && (
                    <Button
                      onClick={onRegenerate}
                      disabled={isRegenerating}
                      variant="outline"
                      size="sm"
                      className="h-10 px-5 bg-gradient-to-r from-white/90 to-white/70 hover:from-white hover:to-white/90 border-primary/30 hover:border-primary/50 text-primary hover:text-primary/90 font-semibold rounded-full transition-all duration-200 shadow-md hover:shadow-lg backdrop-blur-sm"
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isRegenerating ? 'animate-spin' : ''}`} />
                      {isRegenerating ? 'Generating...' : 'Refresh'}
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0">
              <div className="grid gap-4 p-6">
                {sortedInsights.map((insight, index) => (
                  <motion.div 
                    key={index} 
                    variants={itemVariants}
                    whileHover={{ scale: 1.01, y: -2 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  >
                    <div className={cn(
                      "group relative overflow-hidden rounded-2xl border-2 shadow-lg hover:shadow-2xl transition-all duration-300",
                      "bg-gradient-to-br from-white/90 via-white/95 to-white/90 backdrop-blur-sm",
                      getInsightCardStyle(insight.type)
                    )}>
                      {/* Decorative gradient border on left */}
                      <div 
                        className="absolute left-0 top-0 bottom-0 w-1.5 group-hover:w-2 transition-all duration-300"
                        style={{
                          background: insight.type === 'warning' ? 'linear-gradient(180deg, hsl(var(--scoring-average)), hsl(var(--scoring-poor)))' : 
                                      insight.type === 'recommendation' ? 'linear-gradient(180deg, hsl(var(--category-cosmetic)), hsl(var(--primary)))' : 
                                      insight.type === 'connection' ? 'linear-gradient(180deg, hsl(var(--scoring-excellent)), hsl(var(--scoring-good)))' : 
                                      'hsl(var(--muted-foreground))'
                        }}
                      />
                      
                      <div className="p-6">
                        <div className="flex items-start gap-5">
                          {/* Icon */}
                          <div className="flex-shrink-0 relative">
                            <div className="absolute inset-0 bg-primary/10 rounded-xl blur-md"></div>
                            <div className="relative p-3.5 rounded-xl bg-gradient-to-br from-white to-gray-50/50 border-2 border-white/60 shadow-lg">
                              {getTypeIcon(insight.type)}
                            </div>
                          </div>
                          
                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 mb-3">
                              <h4 className="font-black text-xl text-foreground leading-tight flex-1">
                                {insight.title}
                              </h4>
                              <Badge 
                                variant="outline" 
                                className={cn(
                                  "flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full shadow-sm transition-all",
                                  insight.type === 'warning' && 'border-scoring-average/50 text-scoring-average bg-gradient-to-r from-scoring-average/10 to-scoring-average/5',
                                  insight.type === 'recommendation' && 'border-category-cosmetic/50 text-category-cosmetic bg-gradient-to-r from-category-cosmetic/10 to-category-cosmetic/5',
                                  insight.type === 'connection' && 'border-scoring-excellent/50 text-scoring-excellent bg-gradient-to-r from-scoring-excellent/10 to-scoring-excellent/5',
                                  !['warning', 'recommendation', 'connection'].includes(insight.type) && 'border-border text-foreground bg-muted'
                                )}
                              >
                                {insight.type === 'connection' ? '🔗 Connection' : 
                                 insight.type === 'recommendation' ? '💡 Recommendation' : 
                                 insight.type === 'warning' ? '⚠️ Warning' : insight.type}
                              </Badge>
                            </div>
                            
                            {/* Description */}
                            <p className="text-base text-muted-foreground mb-5 leading-relaxed">
                              {insight.description}
                            </p>
                            
                            {/* Metadata row */}
                            <div className="flex flex-col lg:flex-row gap-4">
                              {/* Category flow */}
                              {insight.relatedCategories.length > 1 && (
                                <div className="flex-1">
                                  {renderMobileCategoryFlow(insight.relatedCategories)}
                                </div>
                              )}
                              
                              {/* Confidence indicator */}
                              {insight.confidence !== undefined && (
                                <div className="lg:min-w-[200px]">
                                  {renderConfidenceIndicator(insight.confidence)}
                                </div>
                              )}
                            </div>
                            
                            {/* Effects */}
                            {insight.effects && insight.effects.length > 0 && renderMobileEffects(insight.effects)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <Card className="overflow-hidden border-2 border-primary/10 rounded-3xl bg-gradient-to-br from-card via-card/95 to-primary/5 shadow-lg">
          <CardContent className="text-center py-16 px-6">
            <div className="relative inline-block mb-6">
              <div className="absolute inset-0 bg-primary/20 rounded-full blur-2xl"></div>
              <div className="relative w-24 h-24 bg-gradient-to-br from-primary/30 via-primary/20 to-primary/10 rounded-full flex items-center justify-center mx-auto border-2 border-primary/30 shadow-xl">
                <Sparkles className="h-12 w-12 text-primary animate-pulse" />
              </div>
            </div>
            <h3 className="text-2xl font-black text-foreground mb-3">No Insights Generated Yet</h3>
            <p className="text-muted-foreground text-base max-w-md mx-auto mb-8 leading-relaxed">
              Complete analyses across different categories to unlock personalized AI-powered health connections and recommendations.
            </p>
            {onRegenerate && (
              <Button
                onClick={onRegenerate}
                disabled={isRegenerating}
                className="bg-gradient-to-r from-primary via-primary/95 to-primary/90 hover:from-primary/95 hover:via-primary hover:to-primary text-primary-foreground font-bold px-8 py-4 rounded-full shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105"
              >
                <Sparkles className={`h-5 w-5 mr-2 ${isRegenerating ? 'animate-spin' : ''}`} />
                {isRegenerating ? 'Generating Insights...' : 'Generate Insights Now'}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};