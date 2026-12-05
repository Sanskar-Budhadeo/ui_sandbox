
import { SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";

interface CameraSwitchButtonProps {
  onClick: () => void;
  disabled: boolean;
  category?: ProductCategory;
  facingMode: "user" | "environment";
}

export const CameraSwitchButton = ({ 
  onClick, 
  disabled, 
  category = "neutral",
  facingMode 
}: CameraSwitchButtonProps) => {
  const getButtonClasses = () => {
    const baseClasses = "rounded-full border";
    
    switch (category) {
      case "medicine":
        return `${baseClasses} bg-black/40 border-medicine-primary/70 hover:bg-medicine-primary/20`;
      case "cosmetic":
        return `${baseClasses} bg-black/40 border-cosmetic-primary/70 hover:bg-cosmetic-primary/20`;
      case "skin":
        return `${baseClasses} bg-black/40 border-skin-primary/70 hover:bg-skin-primary/20`;
      case "hair":
        return `${baseClasses} bg-black/40 border-hair-primary/70 hover:bg-hair-primary/20`;
      default:
        return `${baseClasses} bg-black/40 border-white/30 hover:bg-white/10`;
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
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Button
        variant="outline"
        size="icon"
        className={getButtonClasses()}
        onClick={onClick}
        disabled={disabled}
        title={`Switch to ${facingMode === "environment" ? "front" : "back"} camera`}
      >
        <SwitchCamera color={getIconColor()} className="w-5 h-5" />
      </Button>
    </motion.div>
  );
};
