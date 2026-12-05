import React from "react";
import { motion } from "framer-motion";
import { Stethoscope, AlertTriangle, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsumerWhenToSeeDoctorProps {
  warningSignsToWatch: string[];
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

export const ConsumerWhenToSeeDoctor: React.FC<ConsumerWhenToSeeDoctorProps> = ({
  warningSignsToWatch = [],
  medicineName,
  maxVisible = 5
}) => {
  // Filter out placeholder values
  const validSigns = warningSignsToWatch.filter(sign => !isPlaceholder(sign));
  const visibleSigns = validSigns.slice(0, maxVisible);

  if (visibleSigns.length === 0) {
    return null; // Don't show section if no valid warning signs
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-scoring-poor/30"
    >
      <h3 className="text-sm font-semibold text-scoring-poor mb-3 uppercase tracking-wide flex items-center gap-2">
        <Stethoscope className="h-4 w-4" />
        When to See a Doctor
      </h3>

      <div className="space-y-2">
        {visibleSigns.map((sign, index) => (
          <div
            key={index}
            className="flex items-start gap-2 p-2 rounded-lg bg-scoring-poor/5 border border-scoring-poor/20"
          >
            <AlertTriangle className="h-4 w-4 text-scoring-poor flex-shrink-0 mt-0.5" />
            <p className="text-xs text-foreground leading-relaxed">{sign}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-3 border-t border-border">
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Phone className="h-3 w-3" />
          <span>If symptoms are severe, seek emergency care immediately</span>
        </div>
      </div>
    </motion.div>
  );
};
