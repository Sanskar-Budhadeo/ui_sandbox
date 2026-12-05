import React from "react";
import { motion } from "framer-motion";
import { Sparkles, Leaf, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { ExpandableText } from "@/components/ui/expandable-text";

interface Ingredient {
  name: string;
  benefits?: string;
  concentration?: string;
}

interface ConsumerKeyIngredientsProps {
  ingredients: Ingredient[];
  cleanBeautyScore?: number;
  environmentalImpactScore?: number;
}

const getIngredientIcon = (index: number) => {
  const icons = ["⭐", "💧", "🌿", "✨", "🔬"];
  return icons[index % icons.length];
};

export const ConsumerKeyIngredients: React.FC<ConsumerKeyIngredientsProps> = ({
  ingredients,
  cleanBeautyScore,
  environmentalImpactScore
}) => {
  if (!ingredients || ingredients.length === 0) return null;

  // Take top 5 active ingredients
  const topIngredients = ingredients.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <FlaskConical className="h-4 w-4" />
        Key Ingredients
      </h3>

      <div className="space-y-3">
        {topIngredients.map((ingredient, index) => (
          <div 
            key={index}
            className="flex items-start gap-3 p-2 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
          >
            <span className="text-lg flex-shrink-0">{getIngredientIcon(index)}</span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-foreground">
                {ingredient.name}
                {ingredient.concentration && (
                  <span className="text-xs text-muted-foreground ml-1">
                    ({ingredient.concentration})
                  </span>
                )}
              </div>
              {ingredient.benefits && (
                <ExpandableText 
                  text={ingredient.benefits} 
                  maxLines={2} 
                  className="mt-0.5"
                />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Clean Beauty / Environmental Scores */}
      {(cleanBeautyScore !== undefined || environmentalImpactScore !== undefined) && (
        <div className="mt-4 pt-3 border-t border-border flex items-center gap-4">
          {cleanBeautyScore !== undefined && (
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 text-scoring-good" />
              <span className="text-xs text-muted-foreground">Clean Beauty:</span>
              <span className={cn(
                "text-sm font-semibold",
                cleanBeautyScore >= 70 ? "text-scoring-good" :
                cleanBeautyScore >= 50 ? "text-scoring-average" : "text-scoring-poor"
              )}>
                {cleanBeautyScore}/100
              </span>
            </div>
          )}
          {environmentalImpactScore !== undefined && (
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-category-cosmetic" />
              <span className="text-xs text-muted-foreground">Eco:</span>
              <span className={cn(
                "text-sm font-semibold",
                environmentalImpactScore >= 70 ? "text-scoring-good" :
                environmentalImpactScore >= 50 ? "text-scoring-average" : "text-scoring-poor"
              )}>
                {environmentalImpactScore}/100
              </span>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
};
