import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, ChevronDown, ChevronUp, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

interface SideEffectsData {
  common?: string[];
  less_common?: string[];
  rare?: string[];
  severe_warning_signs?: string[];
}

interface ConsumerSideEffectsProps {
  sideEffects: SideEffectsData;
}

export const ConsumerSideEffects: React.FC<ConsumerSideEffectsProps> = ({
  sideEffects
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const hasCommon = sideEffects.common && sideEffects.common.length > 0;
  const hasLessCommon = sideEffects.less_common && sideEffects.less_common.length > 0;
  const hasRare = sideEffects.rare && sideEffects.rare.length > 0;
  const hasSevere = sideEffects.severe_warning_signs && sideEffects.severe_warning_signs.length > 0;

  if (!hasCommon && !hasLessCommon && !hasRare && !hasSevere) return null;

  const renderEffectsList = (effects: string[], limit?: number) => {
    const displayEffects = limit ? effects.slice(0, limit) : effects;
    return displayEffects.map((effect, index) => (
      <span key={index} className="inline-flex items-center">
        <span className="mr-1">•</span>
        {effect}
        {index < displayEffects.length - 1 && <span className="mx-1.5">  </span>}
      </span>
    ));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <div 
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
          <Activity className="h-4 w-4" />
          What You Might Feel
        </h3>
        {(hasLessCommon || hasRare) && (
          <button className="text-muted-foreground hover:text-foreground transition-colors">
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {/* Common Side Effects - Always visible */}
        {hasCommon && (
          <div className="bg-scoring-good/10 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-scoring-good"></span>
              <span className="text-xs font-medium text-scoring-good uppercase">
                Common (usually mild)
              </span>
            </div>
            <p className="text-sm text-foreground leading-relaxed">
              {renderEffectsList(sideEffects.common!, 5)}
            </p>
          </div>
        )}

        {/* Less Common - Expandable */}
        <AnimatePresence>
          {isExpanded && hasLessCommon && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-scoring-average/10 rounded-lg p-3"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-2 h-2 rounded-full bg-scoring-average"></span>
                <span className="text-xs font-medium text-scoring-average uppercase">
                  Less Common
                </span>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {renderEffectsList(sideEffects.less_common!)}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Rare - Expandable */}
        <AnimatePresence>
          {isExpanded && hasRare && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-muted/50 rounded-lg p-3"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-2 h-2 rounded-full bg-muted-foreground"></span>
                <span className="text-xs font-medium text-muted-foreground uppercase">
                  Rare
                </span>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {renderEffectsList(sideEffects.rare!)}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Severe Warning Signs - Always visible if present */}
        {hasSevere && (
          <div className="bg-scoring-poor/10 rounded-lg p-3 border border-scoring-poor/20">
            <div className="flex items-center gap-2 mb-1.5">
              <AlertTriangle className="h-4 w-4 text-scoring-poor" />
              <span className="text-xs font-semibold text-scoring-poor uppercase">
                Seek Help Immediately
              </span>
            </div>
            <ul className="space-y-1">
              {sideEffects.severe_warning_signs!.slice(0, 4).map((warning, index) => (
                <li key={index} className="text-sm text-foreground flex items-start gap-2">
                  <span className="text-scoring-poor mt-0.5">•</span>
                  {warning}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Expand prompt */}
      {!isExpanded && (hasLessCommon || hasRare) && (
        <button 
          onClick={() => setIsExpanded(true)}
          className="mt-2 text-xs text-primary hover:underline"
        >
          Show all side effects
        </button>
      )}
    </motion.div>
  );
};
