import React from "react";
import { motion } from "framer-motion";
import { Pill, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsumerCommonUsesProps {
  uses: string[];
  medicineName?: string;
  maxVisible?: number;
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

export const ConsumerCommonUses: React.FC<ConsumerCommonUsesProps> = ({
  uses = [],
  medicineName,
  maxVisible = 5
}) => {
  // Filter out placeholder values
  const validUses = uses.filter(use => !isPlaceholder(use));
  const visibleUses = validUses.slice(0, maxVisible);

  if (visibleUses.length === 0) {
    return null; // Don't show section if no valid uses
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Pill className="h-4 w-4 text-category-medicine" />
        Commonly Used For
      </h3>

      <div className="flex flex-wrap gap-2">
        {visibleUses.map((use, index) => (
          <div
            key={index}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium",
              "bg-category-medicine-light text-category-medicine border border-category-medicine/20"
            )}
          >
            <CheckCircle className="h-3 w-3" />
            <span>{use}</span>
          </div>
        ))}
      </div>

      {medicineName && (
        <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
          💡 {medicineName} is commonly prescribed for these conditions. Always follow your doctor's advice.
        </p>
      )}
    </motion.div>
  );
};
