import React from "react";
import { motion } from "framer-motion";
import { Layers, ArrowRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { ExpandableText } from "@/components/ui/expandable-text";

interface LayeringInfo {
  applyBefore?: string[];
  applyAfter?: string[];
  waitTime?: string;
}

interface ConsumerLayeringGuideProps {
  layering: LayeringInfo;
  productName?: string;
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

export const ConsumerLayeringGuide: React.FC<ConsumerLayeringGuideProps> = ({
  layering,
  productName = "This product"
}) => {
  const validBefore = (layering.applyBefore || []).filter(item => !isPlaceholder(item));
  const validAfter = (layering.applyAfter || []).filter(item => !isPlaceholder(item));
  const hasWaitTime = !isPlaceholder(layering.waitTime);

  if (validBefore.length === 0 && validAfter.length === 0 && !hasWaitTime) {
    return null; // Don't show if no valid layering info
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Layers className="h-4 w-4 text-category-skin" />
        Layering Guide
      </h3>

      <div className="flex items-center justify-between gap-2">
        {/* Before */}
        {validBefore.length > 0 && (
          <div className="flex-1 text-center">
            <div className="text-[10px] uppercase text-muted-foreground mb-1">Apply After</div>
            <div className="space-y-1">
              {validBefore.slice(0, 2).map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-1.5 text-xs px-2 py-1.5 bg-scoring-good/10 rounded-md border border-scoring-good/20"
                >
                  <span className="flex-shrink-0 w-4 h-4 rounded-full bg-scoring-good/20 flex items-center justify-center text-[10px] font-bold text-scoring-good">
                    {index + 1}
                  </span>
                  <span className="text-foreground truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Arrow */}
        {(validBefore.length > 0 || validAfter.length > 0) && (
          <div className="flex-shrink-0">
            <ArrowRight className="h-4 w-4 text-scoring-excellent" />
          </div>
        )}

        {/* This Product */}
        <div className="flex-1 text-center">
          <div className="text-[10px] uppercase text-muted-foreground mb-1">This Product</div>
          <div className="text-xs px-3 py-2 bg-primary/10 rounded-md text-primary font-medium border border-primary/20">
            <ExpandableText 
              text={productName}
              maxLines={1}
              textClassName="text-xs font-medium text-primary"
            />
          </div>
        </div>

        {/* Arrow */}
        {validAfter.length > 0 && (
          <div className="flex-shrink-0">
            <ArrowRight className="h-4 w-4 text-scoring-excellent" />
          </div>
        )}

        {/* After */}
        {validAfter.length > 0 && (
          <div className="flex-1 text-center">
            <div className="text-[10px] uppercase text-muted-foreground mb-1">Then Apply</div>
            <div className="space-y-1">
              {validAfter.slice(0, 2).map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-1.5 text-xs px-2 py-1.5 bg-category-cosmetic-light rounded-md border border-category-cosmetic/20"
                >
                  <span className="flex-shrink-0 w-4 h-4 rounded-full bg-category-cosmetic/20 flex items-center justify-center text-[10px] font-bold text-category-cosmetic">
                    {validBefore.length + index + 2}
                  </span>
                  <span className="text-foreground truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Wait Time */}
      {hasWaitTime && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>Wait time: {layering.waitTime}</span>
          </div>
        </div>
      )}
    </motion.div>
  );
};
