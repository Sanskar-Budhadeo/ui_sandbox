import React from "react";
import { motion } from "framer-motion";
import { Check, X, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { getCompatibilityColors } from "@/components/ui/status-colors";

interface SkinTypeCompatibility {
  dry?: boolean;
  oily?: boolean;
  sensitive?: boolean;
  combination?: boolean;
}

interface ConsumerBestForProps {
  skinTypeCompatibility?: SkinTypeCompatibility;
  categoryType?: "skin" | "hair" | "both";
  productAttributes?: {
    positive_attributes?: Array<{ code: string; label: string }>;
    negative_attributes?: Array<{ code: string; label: string }>;
  };
  comedogenicRating?: number;
}

export const ConsumerBestFor: React.FC<ConsumerBestForProps> = ({
  skinTypeCompatibility,
  categoryType,
  productAttributes,
  comedogenicRating
}) => {
  // Generate "Best For" items
  const bestFor: string[] = [];
  const notIdeal: string[] = [];

  // From skin type compatibility
  if (skinTypeCompatibility) {
    if (skinTypeCompatibility.dry) bestFor.push("Dry skin");
    else notIdeal.push("Dry skin");
    
    if (skinTypeCompatibility.oily) bestFor.push("Oily skin");
    else notIdeal.push("Oily skin");
    
    if (skinTypeCompatibility.sensitive) bestFor.push("Sensitive skin");
    else notIdeal.push("Sensitive skin");
    
    if (skinTypeCompatibility.combination) bestFor.push("Combination skin");
  }

  // From comedogenic rating
  if (comedogenicRating !== undefined) {
    if (comedogenicRating <= 1) {
      bestFor.push("Acne-prone skin");
    } else if (comedogenicRating >= 3) {
      notIdeal.push("Acne-prone skin");
    }
  }

  // From product attributes
  if (productAttributes?.positive_attributes) {
    productAttributes.positive_attributes.slice(0, 3).forEach(attr => {
      if (!bestFor.includes(attr.label)) {
        bestFor.push(attr.label);
      }
    });
  }

  if (productAttributes?.negative_attributes) {
    productAttributes.negative_attributes.slice(0, 2).forEach(attr => {
      if (!notIdeal.includes(attr.label)) {
        notIdeal.push(attr.label);
      }
    });
  }

  // Limit items for clean display
  const displayBestFor = bestFor.slice(0, 5);
  const displayNotIdeal = notIdeal.slice(0, 3);

  if (displayBestFor.length === 0 && displayNotIdeal.length === 0) return null;

  const compatibleColors = getCompatibilityColors(true);
  const notCompatibleColors = getCompatibilityColors(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Target className="h-4 w-4" />
        Suitability
      </h3>

      <div className="grid grid-cols-2 gap-4">
        {/* Best For Column */}
        <div>
          <div className={cn(
            "flex items-center gap-1.5 mb-2 px-2 py-1 rounded-md w-fit",
            compatibleColors.bg
          )}>
            <Check className={cn("h-4 w-4", compatibleColors.text)} />
            <span className={cn("text-xs font-medium uppercase", compatibleColors.text)}>Best For</span>
          </div>
          <ul className="space-y-1.5">
            {displayBestFor.map((item, index) => (
              <li 
                key={index} 
                className={cn(
                  "text-sm flex items-center gap-2 px-2 py-1.5 rounded-lg border",
                  compatibleColors.bg,
                  compatibleColors.border
                )}
              >
                <Check className={cn("h-3.5 w-3.5 flex-shrink-0", compatibleColors.text)} />
                <span className="text-foreground">{item}</span>
              </li>
            ))}
            {displayBestFor.length === 0 && (
              <li className="text-xs text-muted-foreground px-2">No specific recommendations</li>
            )}
          </ul>
        </div>

        {/* Not Ideal Column */}
        <div>
          <div className={cn(
            "flex items-center gap-1.5 mb-2 px-2 py-1 rounded-md w-fit",
            notCompatibleColors.bg
          )}>
            <X className={cn("h-4 w-4", notCompatibleColors.text)} />
            <span className={cn("text-xs font-medium uppercase", notCompatibleColors.text)}>Not Ideal</span>
          </div>
          <ul className="space-y-1.5">
            {displayNotIdeal.map((item, index) => (
              <li 
                key={index} 
                className={cn(
                  "text-sm flex items-center gap-2 px-2 py-1.5 rounded-lg border",
                  notCompatibleColors.bg,
                  notCompatibleColors.border
                )}
              >
                <X className={cn("h-3.5 w-3.5 flex-shrink-0", notCompatibleColors.text)} />
                <span className="text-foreground">{item}</span>
              </li>
            ))}
            {displayNotIdeal.length === 0 && (
              <li className="text-xs text-muted-foreground px-2">Generally suitable</li>
            )}
          </ul>
        </div>
      </div>

      {/* Category Type Indicator */}
      {categoryType && (
        <div className="mt-3 pt-3 border-t border-border">
          <span className={cn(
            "text-xs px-2 py-1 rounded-full",
            categoryType === "skin" ? "bg-category-skin-light text-category-skin" :
            categoryType === "hair" ? "bg-category-hair-light text-category-hair" :
            "bg-category-cosmetic-light text-category-cosmetic"
          )}>
            {categoryType === "skin" ? "🧴 Skin Care" :
             categoryType === "hair" ? "💇 Hair Care" :
             "✨ Hair & Skin"}
          </span>
        </div>
      )}
    </motion.div>
  );
};
