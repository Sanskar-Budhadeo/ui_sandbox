import React from "react";
import { motion } from "framer-motion";
import { Shield, Droplets, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsumerQuickVerdictProps {
  // For cosmetic
  skinSafetyScore?: number;
  poreCloggingRisk?: "low" | "medium" | "high";
  skinTypeCompatibility?: {
    dry: boolean;
    oily: boolean;
    sensitive: boolean;
    combination: boolean;
  };
  // For medicine
  safetyScore?: number;
  isAuthentic?: boolean;
  authenticityConfidence?: number;
  type: "cosmetic" | "medicine";
}

const getScoreColor = (score: number) => {
  if (score >= 80) return "text-scoring-excellent";
  if (score >= 60) return "text-scoring-good";
  if (score >= 40) return "text-scoring-average";
  return "text-scoring-poor";
};

const getScoreBgColor = (score: number) => {
  if (score >= 80) return "bg-scoring-excellent/10";
  if (score >= 60) return "bg-scoring-good/10";
  if (score >= 40) return "bg-scoring-average/10";
  return "bg-scoring-poor/10";
};

const getScoreLabel = (score: number, type: "safety" | "pore") => {
  if (type === "safety") {
    if (score >= 80) return "Safe for you";
    if (score >= 60) return "Generally safe";
    if (score >= 40) return "Use with caution";
    return "Consult expert";
  }
  return "";
};

const getPoreRiskLabel = (risk: "low" | "medium" | "high") => {
  switch (risk) {
    case "low": return "Won't clog pores";
    case "medium": return "May clog some pores";
    case "high": return "Likely to clog pores";
  }
};

const getPoreRiskColor = (risk: "low" | "medium" | "high") => {
  switch (risk) {
    case "low": return { text: "text-scoring-excellent", bg: "bg-scoring-excellent/10" };
    case "medium": return { text: "text-scoring-average", bg: "bg-scoring-average/10" };
    case "high": return { text: "text-scoring-poor", bg: "bg-scoring-poor/10" };
  }
};

export const ConsumerQuickVerdict: React.FC<ConsumerQuickVerdictProps> = ({
  skinSafetyScore,
  poreCloggingRisk,
  skinTypeCompatibility,
  safetyScore,
  isAuthentic,
  authenticityConfidence,
  type
}) => {
  const skinTypes = [
    { key: "dry", label: "Dry", emoji: "🏜️" },
    { key: "oily", label: "Oily", emoji: "💧" },
    { key: "sensitive", label: "Sensitive", emoji: "🌸" },
    { key: "combination", label: "Combo", emoji: "⚖️" }
  ];

  if (type === "cosmetic") {
    const score = skinSafetyScore || 0;
    const risk = poreCloggingRisk || "medium";
    const riskColors = getPoreRiskColor(risk);

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl p-4 shadow-sm border border-border"
      >
        <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Quick Verdict</h3>
        
        {/* Score Cards */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className={cn("rounded-xl p-4 text-center", getScoreBgColor(score))}>
            <Shield className={cn("h-6 w-6 mx-auto mb-2", getScoreColor(score))} />
            <div className={cn("text-2xl font-bold", getScoreColor(score))}>{score}</div>
            <div className="text-xs text-muted-foreground">Skin Safety</div>
            <div className={cn("text-xs font-medium mt-1", getScoreColor(score))}>
              {getScoreLabel(score, "safety")}
            </div>
          </div>
          
          <div className={cn("rounded-xl p-4 text-center", riskColors.bg)}>
            <Droplets className={cn("h-6 w-6 mx-auto mb-2", riskColors.text)} />
            <div className={cn("text-lg font-bold capitalize", riskColors.text)}>{risk}</div>
            <div className="text-xs text-muted-foreground">Pore Clogging</div>
            <div className={cn("text-xs font-medium mt-1", riskColors.text)}>
              {getPoreRiskLabel(risk)}
            </div>
          </div>
        </div>

        {/* Skin Type Compatibility */}
        {skinTypeCompatibility && (
          <div className="pt-3 border-t border-border">
            <div className="text-xs text-muted-foreground mb-2">Works for:</div>
            <div className="flex flex-wrap gap-2">
              {skinTypes.map(({ key, label, emoji }) => {
                const isCompatible = skinTypeCompatibility[key as keyof typeof skinTypeCompatibility];
                return (
                  <span
                    key={key}
                    className={cn(
                      "px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1",
                      isCompatible 
                        ? "bg-scoring-excellent/10 text-scoring-excellent" 
                        : "bg-muted text-muted-foreground line-through"
                    )}
                  >
                    {emoji} {label}
                    {isCompatible && <CheckCircle className="h-3 w-3" />}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </motion.div>
    );
  }

  // Medicine type
  const medicineScore = safetyScore || 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Safety at a Glance</h3>
      
      <div className="grid grid-cols-2 gap-3">
        <div className={cn("rounded-xl p-4 text-center", getScoreBgColor(medicineScore))}>
          <Shield className={cn("h-6 w-6 mx-auto mb-2", getScoreColor(medicineScore))} />
          <div className={cn("text-2xl font-bold", getScoreColor(medicineScore))}>{medicineScore}</div>
          <div className="text-xs text-muted-foreground">Safety Level</div>
          <div className={cn("text-xs font-medium mt-1", getScoreColor(medicineScore))}>
            {getScoreLabel(medicineScore, "safety")}
          </div>
        </div>
        
        <div className={cn(
          "rounded-xl p-4 text-center",
          isAuthentic ? "bg-scoring-excellent/10" : "bg-scoring-average/10"
        )}>
          <CheckCircle className={cn(
            "h-6 w-6 mx-auto mb-2",
            isAuthentic ? "text-scoring-excellent" : "text-scoring-average"
          )} />
          <div className={cn(
            "text-lg font-bold",
            isAuthentic ? "text-scoring-excellent" : "text-scoring-average"
          )}>
            {isAuthentic ? "Verified" : "Check"}
          </div>
          <div className="text-xs text-muted-foreground">Authenticity</div>
          <div className={cn(
            "text-xs font-medium mt-1",
            isAuthentic ? "text-scoring-excellent" : "text-scoring-average"
          )}>
            {isAuthentic ? "Genuine pack" : "Verify manually"}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
