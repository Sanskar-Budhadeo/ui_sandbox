import React from "react";
import { motion } from "framer-motion";
import { Droplets, Calendar, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface WashFrequencyInfo {
  scalpCondition?: string;
  hairType?: string;
  oilProduction?: string;
}

interface ConsumerWashFrequencyProps {
  washInfo: WashFrequencyInfo;
}

const getWashRecommendation = (info: WashFrequencyInfo): { 
  frequency: string; 
  days: string; 
  tips: string[];
  coWashOk: boolean;
} => {
  const scalp = info.scalpCondition?.toLowerCase() || "";
  const type = info.hairType?.toLowerCase() || "";
  const oil = info.oilProduction?.toLowerCase() || "";

  // Oily scalp
  if (scalp.includes("oily") || oil.includes("high") || oil.includes("excessive")) {
    return {
      frequency: "Every 1-2 days",
      days: "1-2",
      tips: [
        "Use a clarifying shampoo once a week",
        "Avoid heavy conditioners on scalp",
        "Rinse with cool water to reduce oil"
      ],
      coWashOk: false
    };
  }

  // Dry scalp
  if (scalp.includes("dry") || scalp.includes("flaky")) {
    return {
      frequency: "Every 3-4 days",
      days: "3-4",
      tips: [
        "Use a moisturizing, sulfate-free shampoo",
        "Apply scalp oil between washes",
        "Avoid hot water"
      ],
      coWashOk: true
    };
  }

  // Curly/coily hair
  if (type.includes("curly") || type.includes("coily") || type.includes("type 3") || type.includes("type 4")) {
    return {
      frequency: "Every 5-7 days",
      days: "5-7",
      tips: [
        "Co-wash (conditioner only) between washes",
        "Deep condition weekly",
        "Use leave-in conditioner after washing"
      ],
      coWashOk: true
    };
  }

  // Damaged hair
  if (type.includes("damaged") || type.includes("treated")) {
    return {
      frequency: "Every 2-3 days",
      days: "2-3",
      tips: [
        "Use protein-free, gentle shampoo",
        "Always use conditioner",
        "Avoid washing with hot water"
      ],
      coWashOk: true
    };
  }

  // Default/normal
  return {
    frequency: "Every 2-3 days",
    days: "2-3",
    tips: [
      "Adjust based on how your hair feels",
      "Use dry shampoo between washes if needed",
      "Focus shampoo on scalp, conditioner on ends"
    ],
    coWashOk: false
  };
};

// Helper to get frequency color based on wash days
const getFrequencyColor = (days: string) => {
  const num = parseInt(days);
  if (num <= 1) return { bg: 'bg-scoring-average/10', text: 'text-scoring-average', border: 'border-scoring-average/20' };
  if (num <= 3) return { bg: 'bg-scoring-excellent/10', text: 'text-scoring-excellent', border: 'border-scoring-excellent/20' };
  if (num <= 5) return { bg: 'bg-scoring-good/10', text: 'text-scoring-good', border: 'border-scoring-good/20' };
  return { bg: 'bg-category-hair/10', text: 'text-category-hair', border: 'border-category-hair/20' };
};

export const ConsumerWashFrequency: React.FC<ConsumerWashFrequencyProps> = ({
  washInfo
}) => {
  const recommendation = getWashRecommendation(washInfo);
  const frequencyColor = getFrequencyColor(recommendation.days);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Droplets className="h-4 w-4 text-category-hair" />
        Wash Frequency Guide
      </h3>

      <div className="flex items-center gap-4 mb-3">
        {/* Main Recommendation - Enhanced with color coding */}
        <div className={cn(
          "flex-1 p-3 rounded-lg border",
          frequencyColor.bg,
          frequencyColor.border
        )}>
          <div className="flex items-center gap-2">
            <Calendar className={cn("h-5 w-5", frequencyColor.text)} />
            <span className={cn("text-lg font-bold", frequencyColor.text)}>
              {recommendation.frequency}
            </span>
          </div>
          {washInfo.scalpCondition && (
            <p className="text-xs text-muted-foreground mt-1">
              Based on your {washInfo.scalpCondition.toLowerCase()} scalp
            </p>
          )}
        </div>

        {/* Co-wash badge - Enhanced */}
        <div className="text-center">
          <div className="text-[10px] uppercase text-muted-foreground mb-1">Co-Wash</div>
          {recommendation.coWashOk ? (
            <div className="text-xs px-2.5 py-1.5 bg-scoring-excellent/10 rounded-full text-scoring-excellent font-medium border border-scoring-excellent/20">
              ✓ OK
            </div>
          ) : (
            <div className="text-xs px-2.5 py-1.5 bg-scoring-poor/10 rounded-full text-scoring-poor font-medium border border-scoring-poor/20">
              ✗ Skip
            </div>
          )}
        </div>
      </div>

      {/* Tips */}
      <div className="space-y-2">
        {recommendation.tips.map((tip, index) => (
          <div
            key={index}
            className="flex items-start gap-2 text-xs p-2 rounded-lg bg-muted/30"
          >
            <Info className="h-3 w-3 flex-shrink-0 mt-0.5 text-category-hair" />
            <span className="text-foreground">{tip}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 pt-3 border-t border-border">
        <p className="text-xs text-muted-foreground text-center">
          💡 Listen to your hair - adjust based on how it looks and feels
        </p>
      </div>
    </motion.div>
  );
};
