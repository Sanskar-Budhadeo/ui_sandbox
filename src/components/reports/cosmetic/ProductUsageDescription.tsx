import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Sparkles } from "lucide-react";
import { motion } from "framer-motion";

interface ProductUsageDescriptionProps {
  description: string;
  isInferred?: boolean;
}

export const ProductUsageDescription: React.FC<ProductUsageDescriptionProps> = ({
  description,
  isInferred = false,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="mb-3 sm:mb-4"
    >
      <Card className="border-none shadow-lg bg-gradient-to-r from-primary/5 to-accent/5">
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-start gap-2 sm:gap-3">
            <div className="flex-shrink-0">
              <div className="p-2 sm:p-2.5 bg-primary/10 rounded-full">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <h3 className="text-sm sm:text-base font-semibold text-gray-800">How to Use</h3>
                {isInferred && (
                  <div className="inline-flex items-center gap-1 bg-accent/20 text-accent-foreground px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium">
                    <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    AI Suggested
                  </div>
                )}
              </div>
              <p className="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">
                {description}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};