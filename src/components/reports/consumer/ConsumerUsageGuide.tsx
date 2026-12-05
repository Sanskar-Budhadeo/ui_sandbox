import React from "react";
import { motion } from "framer-motion";
import { Clock, Utensils, AlertCircle, Lightbulb, Sun, Moon, Thermometer, Package, Pill, Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import { ExpandableText } from "@/components/ui/expandable-text";
import { getTimeOfDayColors, getStorageColors, type TimeOfDay } from "@/components/ui/status-colors";

interface ConsumerUsageGuideProps {
  // For cosmetic
  usageGuidelines?: string;
  routineIntegration?: {
    morning_routine?: string;
    evening_routine?: string;
    frequency_recommendations?: string;
  };
  storageRequirements?: string;
  // For medicine
  timingGuidance?: {
    best_time_to_take?: string;
    missed_dose_instructions?: string;
    meal_timing?: string;
  };
  usageGuidelinesText?: string;
  dosageDetails?: {
    adult_dosage?: string;
    maximum_daily_dose?: string;
    pediatric_dosage?: string;
    duration_of_treatment?: string;
  };
  type: "cosmetic" | "medicine";
}

export const ConsumerUsageGuide: React.FC<ConsumerUsageGuideProps> = ({
  usageGuidelines,
  routineIntegration,
  timingGuidance,
  dosageDetails,
  storageRequirements,
  type
}) => {
  if (type === "cosmetic") {
    const isMorning = routineIntegration?.morning_routine;
    const isEvening = routineIntegration?.evening_routine;
    
    // Determine time of day
    const timeOfDay: TimeOfDay = isMorning && isEvening ? "both" : isMorning ? "morning" : isEvening ? "evening" : "anytime";
    const timeColors = getTimeOfDayColors(timeOfDay);
    const timing = isMorning && isEvening ? "Morning & Evening" : isMorning ? "Morning" : isEvening ? "Evening" : "Any time";
    
    // Get storage colors
    const storageColors = storageRequirements ? getStorageColors(storageRequirements) : null;

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl p-4 shadow-sm border border-border"
      >
        <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
          <Clock className="h-4 w-4" />
          How to Use
        </h3>
        
        <div className="space-y-3">
          {/* When - Visual Card with Color Coding */}
          <div className={cn(
            "flex items-center gap-3 p-3 rounded-lg border",
            timeColors.bg,
            timeColors.border
          )}>
            <div className="flex items-center gap-1">
              {(isMorning || timing === "Any time" || timeOfDay === "both") && (
                <Sun className="h-5 w-5 text-amber-500" />
              )}
              {(isEvening || timeOfDay === "both") && (
                <Moon className="h-5 w-5 text-indigo-500" />
              )}
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Best Time</div>
              <div className={cn("text-sm font-semibold", timeColors.text)}>{timing}</div>
            </div>
          </div>

          {/* How */}
          {usageGuidelines && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/5 border border-primary/10">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Lightbulb className="h-4 w-4 text-primary" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Application</div>
                <ExpandableText 
                  text={usageGuidelines}
                  maxLines={3}
                  textClassName="text-sm text-foreground leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Frequency Tip */}
          {routineIntegration?.frequency_recommendations && (
            <div className="bg-scoring-good/10 border border-scoring-good/20 rounded-lg p-3 flex items-start gap-2">
              <Lightbulb className="h-4 w-4 text-scoring-good flex-shrink-0 mt-0.5" />
              <p className="text-xs text-foreground">
                <span className="font-medium text-scoring-good">Pro Tip: </span>
                {routineIntegration.frequency_recommendations}
              </p>
            </div>
          )}

          {/* Storage for Cosmetics - Enhanced with Color Coding */}
          {storageRequirements && storageColors && (
            <div className={cn(
              "flex items-center gap-2 p-2.5 rounded-lg border",
              storageColors.bg,
              storageColors.border
            )}>
              {storageRequirements.toLowerCase().includes('refrigerat') || storageRequirements.toLowerCase().includes('cold') ? (
                <Snowflake className={cn("h-4 w-4", storageColors.text)} />
              ) : (
                <Thermometer className={cn("h-4 w-4", storageColors.text)} />
              )}
              <span className="text-xs">
                <span className={cn("font-medium", storageColors.text)}>Store:</span>{" "}
                <span className="text-foreground">{storageRequirements}</span>
              </span>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

// Helper to check if a value is a placeholder or "not mentioned" text
  const isPlaceholderText = (value: string | undefined | null): boolean => {
    if (!value) return true;
    const lower = value.toLowerCase();
    return (
      lower.includes('not specified') ||
      lower.includes('not explicitly mentioned') ||
      lower.includes('not mentioned') ||
      lower.includes('n/a') ||
      lower.includes('not available') ||
      lower.includes('not listed') ||
      lower.includes('unknown') ||
      lower.includes('on packaging') ||
      lower.includes('consult') ||
      lower.trim() === ''
    );
  };

  // Filter out placeholder values
  const cleanTimingGuidance = timingGuidance ? {
    best_time_to_take: isPlaceholderText(timingGuidance.best_time_to_take) ? undefined : timingGuidance.best_time_to_take,
    missed_dose_instructions: isPlaceholderText(timingGuidance.missed_dose_instructions) ? undefined : timingGuidance.missed_dose_instructions,
    meal_timing: isPlaceholderText(timingGuidance.meal_timing) ? undefined : timingGuidance.meal_timing
  } : undefined;

  const cleanDosageDetails = dosageDetails ? {
    adult_dosage: isPlaceholderText(dosageDetails.adult_dosage) ? undefined : dosageDetails.adult_dosage,
    maximum_daily_dose: isPlaceholderText(dosageDetails.maximum_daily_dose) ? undefined : dosageDetails.maximum_daily_dose,
    pediatric_dosage: isPlaceholderText(dosageDetails.pediatric_dosage) ? undefined : dosageDetails.pediatric_dosage,
    duration_of_treatment: isPlaceholderText(dosageDetails.duration_of_treatment) ? undefined : dosageDetails.duration_of_treatment
  } : undefined;

  const cleanStorageRequirements = isPlaceholderText(storageRequirements) ? undefined : storageRequirements;

  // Check if we have any valid content to display
  const hasValidContent = cleanDosageDetails?.adult_dosage || 
    cleanTimingGuidance?.meal_timing || 
    cleanTimingGuidance?.best_time_to_take || 
    cleanTimingGuidance?.missed_dose_instructions ||
    cleanStorageRequirements;

  // If no valid content, show a minimal helpful message
  if (!hasValidContent) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl p-4 shadow-sm border border-border"
      >
        <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
          <Pill className="h-4 w-4" />
          How to Take
        </h3>
        <div className="text-center py-3 text-muted-foreground text-sm">
          <p>Follow the dosage instructions on the packaging or as directed by your doctor.</p>
        </div>
      </motion.div>
    );
  }

  // Medicine type - Enhanced with visual dosage card
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Pill className="h-4 w-4" />
        How to Take
      </h3>
      
      <div className="space-y-3">
        {/* Visual Dosage Card */}
        {cleanDosageDetails?.adult_dosage && (
          <div className="p-3 rounded-lg bg-primary/5 border border-primary/10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-2xl">💊</span>
              </div>
              <div className="flex-1">
                <div className="text-xs text-muted-foreground">Adult Dosage</div>
                <div className="text-base font-semibold text-foreground">{cleanDosageDetails.adult_dosage}</div>
                {cleanDosageDetails.maximum_daily_dose && (
                  <div className="text-xs text-scoring-average mt-0.5">
                    Max daily: {cleanDosageDetails.maximum_daily_dose}
                  </div>
                )}
              </div>
            </div>
            {cleanDosageDetails.duration_of_treatment && (
              <div className="mt-2 pt-2 border-t border-primary/10 text-xs text-muted-foreground">
                <span className="font-medium">Duration:</span> {cleanDosageDetails.duration_of_treatment}
              </div>
            )}
          </div>
        )}

        {/* With Food - Visual */}
        {cleanTimingGuidance?.meal_timing && (
          <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
              <Utensils className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">With food?</div>
              <div className="text-sm font-medium text-foreground">{cleanTimingGuidance.meal_timing}</div>
            </div>
          </div>
        )}

        {/* Best Time */}
        {cleanTimingGuidance?.best_time_to_take && (
          <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
              <Clock className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Best time</div>
              <div className="text-sm font-medium text-foreground">{cleanTimingGuidance.best_time_to_take}</div>
            </div>
          </div>
        )}

        {/* Missed Dose - Highlighted */}
        {cleanTimingGuidance?.missed_dose_instructions && (
          <div className="bg-scoring-average/10 border border-scoring-average/20 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-scoring-average flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-medium text-scoring-average">Missed a dose?</div>
              <p className="text-xs text-foreground mt-0.5 leading-relaxed">
                {cleanTimingGuidance.missed_dose_instructions}
              </p>
            </div>
          </div>
        )}

        {/* Storage for Medicine */}
        {cleanStorageRequirements && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
            <Package className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              <span className="font-medium">Store:</span> {cleanStorageRequirements}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};