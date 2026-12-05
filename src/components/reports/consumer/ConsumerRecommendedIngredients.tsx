import React from 'react';
import { Beaker, Info, Star, TrendingUp, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getPriorityColors, type PriorityLevel } from '@/components/ui/status-colors';

interface Ingredient {
  name: string;
  benefit: string;
  priority?: PriorityLevel;
}

interface ConsumerRecommendedIngredientsProps {
  ingredients: string[] | Ingredient[];
  maxItems?: number;
}

const getIngredientBenefit = (ingredient: string): string => {
  const name = ingredient.toLowerCase();
  
  // Skin ingredients
  if (name.includes('hyaluronic')) return 'Deep hydration & plumping';
  if (name.includes('niacinamide')) return 'Pore minimizing & brightening';
  if (name.includes('retinol') || name.includes('retinoid')) return 'Anti-aging & cell renewal';
  if (name.includes('vitamin c') || name.includes('ascorbic')) return 'Brightening & antioxidant protection';
  if (name.includes('vitamin e') || name.includes('tocopherol')) return 'Moisturizing & healing';
  if (name.includes('salicylic')) return 'Unclogs pores & reduces acne';
  if (name.includes('glycolic')) return 'Exfoliation & radiance';
  if (name.includes('ceramide')) return 'Barrier repair & moisture lock';
  if (name.includes('peptide')) return 'Collagen boost & firming';
  if (name.includes('spf') || name.includes('sunscreen')) return 'UV protection';
  if (name.includes('azelaic')) return 'Reduces redness & evens tone';
  
  // Hair ingredients
  if (name.includes('keratin')) return 'Strengthens & smooths hair';
  if (name.includes('biotin')) return 'Supports hair growth';
  if (name.includes('argan')) return 'Nourishes & adds shine';
  if (name.includes('coconut')) return 'Deep conditioning & protein retention';
  if (name.includes('tea tree')) return 'Scalp health & dandruff control';
  if (name.includes('castor')) return 'Promotes thicker hair';
  if (name.includes('olaplex') || name.includes('bond')) return 'Repairs broken bonds';
  
  return 'Beneficial for your profile';
};

// Determine priority based on ingredient importance
const getIngredientPriority = (ingredient: string, index: number): PriorityLevel => {
  const name = ingredient.toLowerCase();
  
  // High priority ingredients
  if (name.includes('retinol') || name.includes('vitamin c') || name.includes('hyaluronic') || 
      name.includes('niacinamide') || name.includes('spf') || name.includes('keratin')) {
    return 'high';
  }
  
  // First 2 ingredients are typically more important
  if (index < 2) return 'high';
  if (index < 4) return 'medium';
  return 'low';
};

const getPriorityIcon = (priority: PriorityLevel) => {
  switch (priority) {
    case 'high':
      return Star;
    case 'medium':
      return TrendingUp;
    default:
      return Sparkles;
  }
};

export const ConsumerRecommendedIngredients: React.FC<ConsumerRecommendedIngredientsProps> = ({
  ingredients,
  maxItems = 5
}) => {
  if (!ingredients || ingredients.length === 0) {
    return null;
  }

  const normalizedIngredients: Ingredient[] = ingredients.slice(0, maxItems).map((ing, index) => {
    if (typeof ing === 'string') {
      return { 
        name: ing, 
        benefit: getIngredientBenefit(ing),
        priority: getIngredientPriority(ing, index)
      };
    }
    return {
      ...ing,
      priority: ing.priority || getIngredientPriority(ing.name, index)
    };
  });

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
      <h3 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
        <Beaker className="w-4 h-4 text-primary" />
        Key Ingredients For You
      </h3>
      
      <div className="space-y-2">
        {normalizedIngredients.map((ingredient, index) => {
          const priority = ingredient.priority || 'medium';
          const priorityColors = getPriorityColors(priority);
          const PriorityIcon = getPriorityIcon(priority);
          
          return (
            <div 
              key={index}
              className={cn(
                "flex items-start gap-3 p-3 rounded-lg border",
                priorityColors.bg,
                priorityColors.border
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
                priority === 'high' ? 'bg-scoring-excellent/20' : 
                priority === 'medium' ? 'bg-scoring-average/20' : 'bg-muted'
              )}>
                <PriorityIcon className={cn(
                  "h-3.5 w-3.5",
                  priorityColors.text
                )} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-foreground text-sm">{ingredient.name}</p>
                  {priority === 'high' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-scoring-excellent/10 text-scoring-excellent font-medium">
                      Key
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{ingredient.benefit}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 p-2 bg-muted/30 rounded-lg flex items-start gap-2">
        <Info className="w-3 h-3 text-muted-foreground flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">
          Look for products containing these ingredients for best results.
        </p>
      </div>
    </div>
  );
};
