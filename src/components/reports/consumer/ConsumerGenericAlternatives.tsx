import React from "react";
import { motion } from "framer-motion";
import { Wallet, IndianRupee, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ExpandableText } from "@/components/ui/expandable-text";
import { getAvailabilityColors, type AvailabilityStatus } from "@/components/ui/status-colors";

interface GenericAlternative {
  name?: string;
  manufacturer?: string;
  price_inr?: number | string;
  savings_percentage?: number;
  availability?: string;
}

interface ConsumerGenericAlternativesProps {
  alternatives: GenericAlternative[];
  currentMedicineName: string;
  maxVisible?: number;
  productType?: 'pharmaceutical' | 'supplement' | 'ayurvedic' | 'unknown';
}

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

// Helper to determine availability status
const getAvailabilityStatus = (availability?: string): AvailabilityStatus => {
  if (!availability) return 'available';
  const lower = availability.toLowerCase();
  
  if (lower.includes('prescription') || lower.includes('rx')) return 'prescription';
  if (lower.includes('limited') || lower.includes('scarce') || lower.includes('low stock')) return 'limited';
  if (lower.includes('unavailable') || lower.includes('out of stock')) return 'unavailable';
  return 'available';
};

export const ConsumerGenericAlternatives: React.FC<ConsumerGenericAlternativesProps> = ({
  alternatives = [],
  currentMedicineName,
  maxVisible = 3,
  productType = 'unknown'
}) => {
  // Filter out placeholder values - this is the key fix
  const validAlternatives = alternatives.filter(alt => 
    alt.name && 
    !isPlaceholder(alt.name) &&
    !isPlaceholder(alt.manufacturer)
  );
  
  const visibleAlternatives = validAlternatives.slice(0, maxVisible);

  // Determine if this is a supplement based on product type or medicine name patterns
  const isSupplement = productType === 'supplement' || 
    currentMedicineName.toLowerCase().includes('supplement') ||
    currentMedicineName.toLowerCase().includes('vitamin') ||
    currentMedicineName.toLowerCase().includes('effervescent') ||
    currentMedicineName.toLowerCase().includes('nutraceutical');

  if (visibleAlternatives.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl p-4 shadow-sm border border-border"
      >
        <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
          <Wallet className="h-4 w-4 text-muted-foreground" />
          Generic Alternatives
        </h3>
        <div className="text-center py-4 text-muted-foreground text-sm">
          <Wallet className="h-8 w-8 mx-auto mb-2 opacity-30" />
          {isSupplement ? (
            <p>This is a dietary supplement. Generic alternatives are only available for pharmaceutical medicines.</p>
          ) : (
            <p>No generic alternatives found. Ask your pharmacist about available options.</p>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Wallet className="h-4 w-4 text-scoring-excellent" />
        Save Money with Generics
      </h3>

      <div className="space-y-2">
        {visibleAlternatives.map((alt, index) => {
          const availabilityStatus = getAvailabilityStatus(alt.availability);
          const availabilityColors = getAvailabilityColors(availabilityStatus);
          
          return (
            <div
              key={index}
              className="flex items-center justify-between p-3 rounded-lg bg-scoring-excellent/5 border border-scoring-excellent/20"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <CheckCircle className="h-4 w-4 text-scoring-excellent flex-shrink-0" />
                  <span className="text-sm font-medium text-foreground truncate">
                    {alt.name || "Generic Alternative"}
                  </span>
                  {/* Availability Badge */}
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.5 rounded-full font-medium flex items-center gap-1",
                    availabilityColors.bg,
                    availabilityColors.text
                  )}>
                    {availabilityStatus === 'limited' && <Clock className="h-2.5 w-2.5" />}
                    {availabilityStatus === 'prescription' && <span>℞</span>}
                    {availabilityStatus === 'unavailable' && <AlertCircle className="h-2.5 w-2.5" />}
                    {availabilityColors.label}
                  </span>
                </div>
                {alt.manufacturer && (
                  <ExpandableText 
                    text={`by ${alt.manufacturer}`} 
                    maxLines={1} 
                    className="ml-6 mt-0.5"
                  />
                )}
              </div>
              
              <div className="text-right flex-shrink-0 ml-2">
                {alt.price_inr && (
                  <div className="flex items-center text-sm font-bold text-scoring-excellent">
                    <IndianRupee className="h-3 w-3" />
                    {typeof alt.price_inr === 'number' ? alt.price_inr.toFixed(0) : alt.price_inr}
                  </div>
                )}
                {alt.savings_percentage && (
                  <div className="text-[10px] text-scoring-excellent bg-scoring-excellent/10 px-1.5 py-0.5 rounded-full">
                    Save {alt.savings_percentage}%
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-border">
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <span>💡</span>
          <span>Ask your pharmacist about generic options</span>
        </div>
      </div>
    </motion.div>
  );
};
