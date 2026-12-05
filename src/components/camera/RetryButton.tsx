
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";

interface RetryButtonProps {
  onClick: () => void;
  disabled: boolean;
  category?: ProductCategory;
}

export const RetryButton = ({ onClick, disabled, category = "neutral" }: RetryButtonProps) => {
  const getButtonClasses = () => {
    const baseClasses = "w-16 h-16 rounded-full border-2";
    
    switch (category) {
      case "medicine":
        return `${baseClasses} bg-black/40 border-medicine-primary/70`;
      case "cosmetic":
        return `${baseClasses} bg-black/40 border-cosmetic-primary/70`;
      case "skin":
        return `${baseClasses} bg-black/40 border-skin-primary/70`;
      case "hair":
        return `${baseClasses} bg-black/40 border-hair-primary/70`;
      default:
        return `${baseClasses} bg-black/40 border-white/30`;
    }
  };
  
  const getIconColor = () => {
    switch (category) {
      case "medicine": return "#8B5CF6"; // Medicine purple
      case "cosmetic": return "#3B82F6"; // Cosmetic blue
      case "skin": return "#10B981"; // Skin green
      case "hair": return "#F59E0B"; // Hair amber
      default: return "#ffffff"; // White for neutral
    }
  };

  return (
    <motion.div
      whileTap={{ scale: 0.95 }}
      whileHover={{ scale: 1.05 }}
    >
      <Button aria-label="Refresh"
        variant="outline"
        size="icon"
        className={getButtonClasses()}
        onClick={onClick}
        disabled={disabled}
      >
        <RefreshCw color={getIconColor()} className="w-6 h-6" />
      </Button>
    </motion.div>
  );
};
