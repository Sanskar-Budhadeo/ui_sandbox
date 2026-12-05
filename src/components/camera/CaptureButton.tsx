
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";

interface CaptureButtonProps {
  onClick: () => void;
  disabled: boolean;
  category?: ProductCategory;
}

export const CaptureButton = ({ onClick, disabled, category = "neutral" }: CaptureButtonProps) => {
  const getButtonClasses = () => {
    const baseClasses = "w-18 h-18 rounded-full border-4";
    
    switch (category) {
      case "medicine":
        return `${baseClasses} bg-white/90 border-medicine-primary`;
      case "cosmetic":
        return `${baseClasses} bg-white/90 border-cosmetic-primary`;
      case "skin":
        return `${baseClasses} bg-white/90 border-skin-primary`;
      case "hair":
        return `${baseClasses} bg-white/90 border-hair-primary`;
      default:
        return `${baseClasses} bg-white border-white/70`;
    }
  };
  
  const getIconColor = () => {
    switch (category) {
      case "medicine": return "#8B5CF6"; // Medicine purple
      case "cosmetic": return "#3B82F6"; // Cosmetic blue
      case "skin": return "#10B981"; // Skin green
      case "hair": return "#F59E0B"; // Hair amber
      default: return "#6B7280"; // Gray for neutral
    }
  };

  return (
    <motion.div
      whileTap={{ scale: 0.95 }}
      whileHover={{ scale: 1.05 }}
    >
      <Button aria-label="Capture"
        variant="outline"
        size="icon"
        className={getButtonClasses()}
        onClick={onClick}
        disabled={disabled}
        style={{ width: "70px", height: "70px" }}
      >
        <Camera color={getIconColor()} className="w-8 h-8" />
      </Button>
    </motion.div>
  );
};
