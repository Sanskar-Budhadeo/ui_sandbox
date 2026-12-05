import React from "react";
import { motion } from "framer-motion";
import { Sparkles, AlertTriangle, CheckCircle, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsumerPersonalizationProps {
  recommendations: string[];
  warnings: string[];
  compatibilityScore?: number;
  userSkinType?: string;
}

export const ConsumerPersonalization: React.FC<ConsumerPersonalizationProps> = ({
  recommendations = [],
  warnings = [],
  compatibilityScore,
  userSkinType
}) => {
  const hasContent = recommendations.length > 0 || warnings.length > 0;

  if (!hasContent) return null;

  const getCompatibilityColor = (score: number) => {
    if (score >= 80) return "text-scoring-excellent";
    if (score >= 60) return "text-scoring-good";
    if (score >= 40) return "text-scoring-average";
    return "text-scoring-poor";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-xl p-4 shadow-sm border border-primary/20"
    >
      <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        For You
      </h3>

      {/* Compatibility Score */}
      {compatibilityScore !== undefined && (
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-border">
          <div className="text-xs text-muted-foreground">
            Compatibility with your {userSkinType || "skin"} type
          </div>
          <div className={cn(
            "text-lg font-bold",
            getCompatibilityColor(compatibilityScore)
          )}>
            {compatibilityScore}%
          </div>
        </div>
      )}

      {/* Personalized Warnings */}
      {warnings.length > 0 && (
        <div className="mb-3 space-y-2">
          {warnings.slice(0, 2).map((warning, index) => (
            <div
              key={index}
              className="flex items-start gap-2 p-2.5 rounded-lg bg-scoring-poor/10 border border-scoring-poor/20"
            >
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-scoring-poor/20 flex items-center justify-center">
                <AlertTriangle className="h-3 w-3 text-scoring-poor" />
              </div>
              <p className="text-xs text-foreground leading-relaxed">{warning}</p>
            </div>
          ))}
        </div>
      )}

      {/* Personalized Tips */}
      {recommendations.length > 0 && (
        <div className="space-y-2">
          {recommendations.slice(0, 3).map((tip, index) => (
            <div
              key={index}
              className="flex items-start gap-2 p-2.5 rounded-lg bg-scoring-excellent/10 border border-scoring-excellent/20"
            >
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-scoring-excellent/20 flex items-center justify-center">
                <CheckCircle className="h-3 w-3 text-scoring-excellent" />
              </div>
              <p className="text-xs text-foreground leading-relaxed">{tip}</p>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};
