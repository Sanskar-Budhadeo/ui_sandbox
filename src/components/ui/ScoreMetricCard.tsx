import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { ScoreRangeIndicator } from "./ScoreRangeIndicator";
import { CategoryType } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface ScoreMetricCardProps {
  title: string;
  score: number;
  category: CategoryType;
  metricType: string;
  icon?: LucideIcon;
  description?: string;
  showActionMessage?: boolean;
  variant?: "default" | "compact" | "detailed";
  className?: string;
}

export const ScoreMetricCard: React.FC<ScoreMetricCardProps> = ({
  title,
  score,
  category,
  metricType,
  icon: Icon,
  description,
  showActionMessage = true,
  variant = "detailed",
  className
}) => {
  return (
    <motion.div
      whileHover={{ y: -2, scale: 1.01 }}
      transition={{ duration: 0.2 }}
      className="w-full"
    >
      <Card className={cn("border-none shadow-md hover:shadow-lg transition-all duration-300 h-full", className)}>
        <CardContent className="p-4">
          {/* Header */}
          <div className="flex items-center gap-3 mb-4">
            {Icon && (
              <div className="p-2 bg-muted rounded-lg">
                <Icon className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div className="flex-1">
              <h3 className="font-semibold text-foreground">{title}</h3>
              {description && (
                <p className="text-xs text-muted-foreground mt-1">{description}</p>
              )}
            </div>
          </div>

          {/* Score Indicator */}
          <ScoreRangeIndicator
            score={score}
            category={category}
            metricType={metricType}
            variant={variant}
            showProgress={true}
            showDescription={true}
            showActionMessage={showActionMessage}
            size="md"
          />
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default ScoreMetricCard;