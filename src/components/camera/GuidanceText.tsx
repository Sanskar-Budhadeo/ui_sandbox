
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";

interface GuidanceTextProps {
  isProcessing: boolean;
  category?: ProductCategory;
}

export const GuidanceText = ({ isProcessing, category = "neutral" }: GuidanceTextProps) => {
  const getCategoryColor = () => {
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
      className="absolute top-8 left-0 right-0 flex justify-center"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <motion.div 
        className="bg-black/70 backdrop-blur-lg px-6 py-3 rounded-full border border-white/10"
        animate={{ 
          boxShadow: isProcessing ? 
            ["0 0 0 rgba(255,255,255,0.1)", "0 0 10px rgba(255,255,255,0.3)", "0 0 0 rgba(255,255,255,0.1)"] : 
            "none" 
        }}
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        {isProcessing ? (
          <div className="flex items-center" style={{ color: getCategoryColor() }}>
            <Loader2 className="animate-spin mr-2 h-5 w-5" />
            <span className="font-medium">
              {category === "skin" ? "Analyzing 5 facial regions..." :
               category === "hair" ? "Processing 6 hair angles..." :
               `Processing your ${category} analysis...`}
            </span>
          </div>
        ) : (
          <p className="text-white/90 font-medium">
            {category === "skin" ? "Position your face for detailed skin analysis" :
             category === "hair" ? "Position your head for comprehensive hair assessment" :
             `Position your ${category} in the frame`}
          </p>
        )}
      </motion.div>
    </motion.div>
  );
};
