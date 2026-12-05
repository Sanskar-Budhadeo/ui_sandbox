import React from "react";
import { motion } from "framer-motion";
import { Flame, Thermometer, AlertTriangle, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeatStylingInfo {
  maxTemperature?: number | string;
  recommendedTemperature?: number | string;
  damageLevel?: string;
  hairType?: string;
}

interface ConsumerHeatStylingGuideProps {
  heatInfo: HeatStylingInfo;
}

const getTemperatureColor = (temp: number) => {
  if (temp <= 150) return { text: "text-scoring-excellent", bg: "bg-scoring-excellent/10", border: "border-scoring-excellent/20", label: "Low Heat" };
  if (temp <= 180) return { text: "text-scoring-good", bg: "bg-scoring-good/10", border: "border-scoring-good/20", label: "Medium Heat" };
  if (temp <= 200) return { text: "text-scoring-average", bg: "bg-scoring-average/10", border: "border-scoring-average/20", label: "High Heat" };
  return { text: "text-scoring-poor", bg: "bg-scoring-poor/10", border: "border-scoring-poor/20", label: "Very High Heat" };
};

const getTemperatureRecommendation = (damageLevel?: string, hairType?: string): { max: number; range: string; warning?: string } => {
  const damage = damageLevel?.toLowerCase() || "";
  const type = hairType?.toLowerCase() || "";

  // High damage = lower temps
  if (damage.includes("high") || damage.includes("significant") || damage.includes("severe")) {
    return { 
      max: 150, 
      range: "120-150°C",
      warning: "Your hair is damaged - use lowest settings or avoid heat entirely"
    };
  }

  // Fine/thin hair
  if (type.includes("fine") || type.includes("thin")) {
    return { max: 160, range: "130-160°C" };
  }

  // Normal/medium hair
  if (type.includes("normal") || type.includes("medium") || damage.includes("moderate")) {
    return { max: 180, range: "150-180°C" };
  }

  // Thick/coarse hair
  if (type.includes("thick") || type.includes("coarse")) {
    return { max: 200, range: "180-200°C" };
  }

  // Default
  return { max: 180, range: "150-180°C" };
};

export const ConsumerHeatStylingGuide: React.FC<ConsumerHeatStylingGuideProps> = ({
  heatInfo
}) => {
  const recommendation = getTemperatureRecommendation(heatInfo.damageLevel, heatInfo.hairType);
  const maxTemp = heatInfo.maxTemperature 
    ? (typeof heatInfo.maxTemperature === 'number' ? heatInfo.maxTemperature : parseInt(heatInfo.maxTemperature))
    : recommendation.max;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Flame className="h-4 w-4 text-scoring-average" />
        Heat Styling Guide
      </h3>

      {/* Temperature Display - Enhanced with Color Coding */}
      {(() => {
        const tempColors = getTemperatureColor(maxTemp);
        return (
          <div className={cn(
            "flex items-center justify-between gap-4 mb-3 p-3 rounded-lg border",
            tempColors.bg,
            tempColors.border
          )}>
            {/* Temperature Gauge */}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Thermometer className={cn("h-5 w-5", tempColors.text)} />
                <span className={cn("text-lg font-bold", tempColors.text)}>
                  {maxTemp}°C Max
                </span>
                <span className={cn(
                  "text-[10px] px-1.5 py-0.5 rounded-full font-medium",
                  tempColors.bg,
                  tempColors.text,
                  "border",
                  tempColors.border
                )}>
                  {tempColors.label}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Recommended range: {recommendation.range}
              </p>
            </div>

            {/* Hair Type Badge */}
            {heatInfo.hairType && (
              <div className="text-right">
                <div className="text-[10px] uppercase text-muted-foreground mb-1">Your Hair</div>
                <div className="text-xs px-2 py-1 bg-category-hair-light rounded-full text-category-hair font-medium">
                  {heatInfo.hairType}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Temperature Scale */}
      <div className="relative h-2 bg-muted rounded-full overflow-hidden mb-3">
        <div 
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            width: `${Math.min((maxTemp / 230) * 100, 100)}%`,
            background: `linear-gradient(to right, 
              hsl(var(--scoring-excellent)) 0%, 
              hsl(var(--scoring-good)) 40%, 
              hsl(var(--scoring-average)) 70%, 
              hsl(var(--scoring-poor)) 100%)`
          }}
        />
      </div>

      {/* Warning if damaged */}
      {recommendation.warning && (
        <div className="flex items-start gap-2 p-2 rounded-lg bg-scoring-average/10 border border-scoring-average/20">
          <AlertTriangle className="h-4 w-4 text-scoring-average flex-shrink-0 mt-0.5" />
          <p className="text-xs text-foreground">{recommendation.warning}</p>
        </div>
      )}

      {/* Tips */}
      <div className="mt-3 pt-3 border-t border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Shield className="h-3 w-3" />
          <span>Always use heat protectant spray before styling</span>
        </div>
      </div>
    </motion.div>
  );
};
