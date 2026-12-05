import React from "react";
import { motion } from "framer-motion";
import { Ban, Wine, Baby, Car, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { ExpandableText } from "@/components/ui/expandable-text";

interface SpecialConsiderations {
  pregnancy_category?: string;
  pregnancy_warning?: string;
  breastfeeding_warning?: string;
  children_warning?: string;
  elderly_warning?: string;
  driving_warning?: string;
  alcohol_warning?: string;
}

interface FoodRestriction {
  food_item?: string;
  restriction_type?: string;
  reason?: string;
}

interface ConsumerFoodRestrictionsProps {
  foodRestrictions?: FoodRestriction[];
  specialConsiderations?: SpecialConsiderations;
}

const getRestrictionEmoji = (food: string): string => {
  const lower = food.toLowerCase();
  if (lower.includes("grapefruit")) return "🍊";
  if (lower.includes("alcohol") || lower.includes("wine") || lower.includes("beer")) return "🍷";
  if (lower.includes("dairy") || lower.includes("milk")) return "🥛";
  if (lower.includes("caffeine") || lower.includes("coffee")) return "☕";
  if (lower.includes("juice")) return "🧃";
  if (lower.includes("fruit")) return "🍎";
  if (lower.includes("vitamin")) return "💊";
  if (lower.includes("antacid")) return "💊";
  return "🚫";
};

export const ConsumerFoodRestrictions: React.FC<ConsumerFoodRestrictionsProps> = ({
  foodRestrictions,
  specialConsiderations
}) => {
  const hasRestrictions = foodRestrictions && foodRestrictions.length > 0;
  const hasAlcoholWarning = specialConsiderations?.alcohol_warning;
  const hasDrivingWarning = specialConsiderations?.driving_warning;
  const hasPregnancyWarning = specialConsiderations?.pregnancy_warning || specialConsiderations?.pregnancy_category;
  const hasChildrenWarning = specialConsiderations?.children_warning;

  if (!hasRestrictions && !hasAlcoholWarning && !hasDrivingWarning && !hasPregnancyWarning && !hasChildrenWarning) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Ban className="h-4 w-4" />
        Avoid While Taking
      </h3>

      <div className="space-y-2">
        {/* Food Restrictions */}
        {hasRestrictions && foodRestrictions!.slice(0, 4).map((restriction, index) => (
          <div 
            key={index}
            className="flex items-center gap-3 p-2 rounded-lg bg-scoring-average/10"
          >
            <span className="text-lg">{getRestrictionEmoji(restriction.food_item || "")}</span>
            <div className="flex-1">
              <span className="text-sm font-medium text-foreground">
                {restriction.food_item}
              </span>
              {restriction.reason && (
                <ExpandableText 
                  text={restriction.reason} 
                  maxLines={1}
                />
              )}
            </div>
          </div>
        ))}

        {/* Special Consideration Icons */}
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-border">
          {hasAlcoholWarning && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-scoring-poor/10 text-scoring-poor">
              <Wine className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">No Alcohol</span>
            </div>
          )}
          
          {hasDrivingWarning && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-scoring-average/10 text-scoring-average">
              <Car className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">Affects Driving</span>
            </div>
          )}

          {hasPregnancyWarning && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-scoring-poor/10 text-scoring-poor">
              <Baby className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">
                {specialConsiderations?.pregnancy_category 
                  ? `Pregnancy Cat. ${specialConsiderations.pregnancy_category}`
                  : "Pregnancy Warning"}
              </span>
            </div>
          )}

          {hasChildrenWarning && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-scoring-average/10 text-scoring-average">
              <CircleAlert className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">Children Caution</span>
            </div>
          )}
        </div>

        {/* Detailed warnings on expand or tooltip */}
        {(specialConsiderations?.pregnancy_warning || specialConsiderations?.alcohol_warning) && (
          <div className="mt-2 p-2 rounded-lg bg-muted/50">
            {specialConsiderations?.alcohol_warning && (
              <p className="text-xs text-muted-foreground mb-1">
                <span className="font-medium">Alcohol:</span> {specialConsiderations.alcohol_warning}
              </p>
            )}
            {specialConsiderations?.pregnancy_warning && (
              <p className="text-xs text-muted-foreground">
                <span className="font-medium">Pregnancy:</span> {specialConsiderations.pregnancy_warning}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};
