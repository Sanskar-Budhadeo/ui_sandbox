import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, ChevronDown, ChevronUp, Baby, Car, Wine, Pill, AlertCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ExpandableText } from "@/components/ui/expandable-text";

interface SpecialConsideration {
  type: string;
  status: "safe" | "caution" | "avoid" | "consult_doctor";
  message: string;
}

interface DrugInteraction {
  drug_name?: string;
  severity?: string;
  description?: string;
}

interface ConsumerWarningsCardProps {
  warnings: string[];
  specialConsiderations?: SpecialConsideration[];
  drugInteractions?: DrugInteraction[];
  keyIngredients?: string[];
  allergenWarnings?: string[];
  type: "cosmetic" | "medicine";
  maxVisible?: number;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case "safe": return { bg: "bg-scoring-excellent/10", text: "text-scoring-excellent", border: "border-scoring-excellent/30" };
    case "caution": return { bg: "bg-scoring-average/10", text: "text-scoring-average", border: "border-scoring-average/30" };
    case "avoid": return { bg: "bg-scoring-poor/10", text: "text-scoring-poor", border: "border-scoring-poor/30" };
    case "consult_doctor": return { bg: "bg-category-medicine-light", text: "text-category-medicine", border: "border-category-medicine/30" };
    default: return { bg: "bg-muted", text: "text-muted-foreground", border: "border-border" };
  }
};

const getConsiderationIcon = (type: string) => {
  switch (type) {
    case "pregnancy":
    case "breastfeeding":
      return <Baby className="h-4 w-4" />;
    case "driving":
      return <Car className="h-4 w-4" />;
    case "alcohol":
      return <Wine className="h-4 w-4" />;
    default:
      return <AlertCircle className="h-4 w-4" />;
  }
};

const getInteractionSeverityColor = (severity: string) => {
  const sev = severity?.toLowerCase() || "";
  if (sev.includes("severe") || sev.includes("life")) {
    return { bg: "bg-scoring-critical/10", text: "text-scoring-critical", icon: XCircle };
  }
  if (sev.includes("moderate")) {
    return { bg: "bg-scoring-poor/10", text: "text-scoring-poor", icon: AlertTriangle };
  }
  return { bg: "bg-scoring-average/10", text: "text-scoring-average", icon: AlertCircle };
};

// Helper to check if a value is a placeholder
const isPlaceholder = (value: string | undefined | null): boolean => {
  if (!value) return true;
  const lower = value.toLowerCase();
  return (
    lower.includes('not specified') ||
    lower.includes('n/a') ||
    lower.includes('not available') ||
    lower.includes('not listed') ||
    lower.includes('unknown') ||
    lower.includes('on packaging') ||
    lower.trim() === ''
  );
};

export const ConsumerWarningsCard: React.FC<ConsumerWarningsCardProps> = ({
  warnings,
  specialConsiderations = [],
  drugInteractions = [],
  keyIngredients = [],
  allergenWarnings = [],
  type,
  maxVisible = 3
}) => {
  const [expanded, setExpanded] = useState(false);

  // Defensive: coerce non-array inputs (DB sometimes returns string / null)
  const toArray = <T,>(v: any): T[] => Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]);
  const safeWarnings = toArray<string>(warnings);
  const safeAllergens = toArray<string>(allergenWarnings);
  const safeConsiderations = toArray<any>(specialConsiderations);
  const safeInteractions = toArray<any>(drugInteractions);

  // Filter out placeholder warnings
  const validWarnings = safeWarnings.filter(w => !isPlaceholder(w));
  const visibleWarnings = expanded ? validWarnings : validWarnings.slice(0, maxVisible);
  const hasMore = validWarnings.length > maxVisible;

  // Priority considerations for medicine - filter out placeholders
  const priorityConsiderations = safeConsiderations.filter(
    c => c && ["pregnancy", "driving", "alcohol"].includes(c.type) && !isPlaceholder(c.message)
  ).slice(0, 3);

  // Top 3 drug interactions - filter out placeholder values
  const topInteractions = safeInteractions.filter(
    i => i && !isPlaceholder(i.drug_name) && !isPlaceholder(i.description)
  ).slice(0, 3);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-scoring-average" />
        {type === "cosmetic" ? "Watch Out" : "Important Warnings"}
      </h3>

      {/* Priority Considerations for Medicine */}
      {type === "medicine" && priorityConsiderations.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {priorityConsiderations.map((consideration, index) => {
            const colors = getStatusColor(consideration.status);
            return (
              <div
                key={index}
                className={cn(
                  "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border",
                  colors.bg, colors.text, colors.border
                )}
              >
                {getConsiderationIcon(consideration.type)}
                <span className="capitalize">{consideration.type.replace("_", " ")}</span>
                <span className="font-bold uppercase text-[10px]">
                  {consideration.status === "safe" ? "✓" : 
                   consideration.status === "avoid" ? "✗" : "!"}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Warnings List */}
      {visibleWarnings.length > 0 && (
        <div className="space-y-2 mb-3">
          {visibleWarnings.map((warning, index) => (
            <div
              key={index}
              className="flex items-start gap-2 p-2 rounded-lg bg-scoring-average/5 border border-scoring-average/20"
            >
              <AlertCircle className="h-4 w-4 text-scoring-average flex-shrink-0 mt-0.5" />
              <p className="text-xs text-foreground leading-relaxed">{warning}</p>
            </div>
          ))}
        </div>
      )}

      {/* Expand/Collapse */}
      {hasMore && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(!expanded)}
          className="w-full text-xs h-8"
        >
          {expanded ? (
            <>Show less <ChevronUp className="h-3 w-3 ml-1" /></>
          ) : (
            <>Show {validWarnings.length - maxVisible} more <ChevronDown className="h-3 w-3 ml-1" /></>
          )}
        </Button>
      )}

      {/* Drug Interactions for Medicine */}
      {type === "medicine" && topInteractions.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
            <Pill className="h-3 w-3" />
            Top Drug Interactions
          </div>
          <div className="space-y-2">
            {topInteractions.map((interaction, index) => {
              const severity = getInteractionSeverityColor(interaction.severity || "");
              const SeverityIcon = severity.icon;
              return (
                <div
                  key={index}
                  className={cn(
                    "flex items-start gap-2 p-2 rounded-lg border",
                    severity.bg
                  )}
                >
                  <SeverityIcon className={cn("h-4 w-4 flex-shrink-0 mt-0.5", severity.text)} />
                  <div className="flex-1 min-w-0">
                    <div className={cn("text-xs font-medium", severity.text)}>
                      {interaction.drug_name || "Interaction"}
                    </div>
                    {interaction.description && (
                      <ExpandableText 
                        text={interaction.description} 
                        maxLines={2} 
                        className="mt-0.5"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Key Ingredients for Cosmetic */}
      {type === "cosmetic" && keyIngredients.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="text-xs font-medium text-muted-foreground mb-2">Key Ingredients</div>
          <div className="flex flex-wrap gap-1.5">
            {keyIngredients.slice(0, 5).map((ingredient, index) => (
              <span
                key={index}
                className="px-2 py-0.5 bg-muted rounded-full text-xs text-muted-foreground"
              >
                {ingredient}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Allergen Warnings for Cosmetic */}
      {type === "cosmetic" && safeAllergens.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="text-xs font-medium text-scoring-poor mb-2">⚠️ Allergen Warnings</div>
          <div className="space-y-1">
            {safeAllergens.slice(0, 3).map((allergen, index) => (
              <div
                key={index}
                className="flex items-center gap-2 text-xs text-scoring-poor bg-scoring-poor/10 px-2 py-1 rounded"
              >
                <AlertCircle className="h-3 w-3" />
                {allergen}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {validWarnings.length === 0 && (
        <div className="text-center py-4 text-muted-foreground text-sm">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
          No specific warnings found
        </div>
      )}
    </motion.div>
  );
};
