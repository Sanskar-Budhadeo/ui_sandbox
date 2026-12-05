
import { motion, AnimatePresence } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";
import { Camera, FileText, Eye, Scissors, Pill } from "lucide-react";

interface EnhancedGuidanceTextProps {
  category: ProductCategory | null;
  isProcessing: boolean;
  capturedImage: boolean;
}

export const EnhancedGuidanceText = ({ 
  category, 
  isProcessing, 
  capturedImage 
}: EnhancedGuidanceTextProps) => {
  // Return null if category is not provided
  if (!category) {
    return null;
  }

  const getCategoryIcon = () => {
    switch (category) {
      case "medicine": return <Pill className="w-5 h-5" />;
      case "cosmetic": return <Scissors className="w-5 h-5" />;
      case "skin": return <Eye className="w-5 h-5" />;
      case "hair": return <FileText className="w-5 h-5" />;
      default: return <Camera className="w-5 h-5" />;
    }
  };

  const getCategoryColor = () => {
    switch (category) {
      case "medicine": return "#8B5CF6";
      case "cosmetic": return "#3B82F6";
      case "skin": return "#10B981";
      case "hair": return "#F59E0B";
      default: return "#ffffff";
    }
  };

  const getGuidanceText = () => {
    if (isProcessing) {
      return `Analyzing your ${category}...`;
    }
    
    if (capturedImage) {
      return "Image captured! Processing...";
    }

    switch (category) {
      case "medicine":
        return "Position the medicine label clearly in the frame";
      case "cosmetic":
        return "Show the product label and ingredients list";
      case "skin":
        return "Position your face or skin area in good lighting";
      case "hair":
        return "Capture your hair showing texture and condition";
      default:
        return "Position your item in the frame";
    }
  };

  const getTips = () => {
    switch (category) {
      case "medicine":
        return ["Ensure text is readable", "Good lighting", "Flat surface"];
      case "cosmetic":
        return ["Show ingredients", "Clear labeling", "Well-lit"];
      case "skin":
        return ["Natural lighting", "Clean skin", "Close-up view"];
      case "hair":
        return ["Natural texture", "Good lighting", "Clear view"];
      default:
        return ["Good lighting", "Clear view", "Steady hands"];
    }
  };

  return (
    <div className="absolute top-20 left-0 right-0 px-4 z-20">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-black/80 backdrop-blur-lg rounded-2xl p-4 mx-auto max-w-sm"
      >
        <div className="flex items-center justify-center mb-3">
          <div 
            className="flex items-center gap-2"
            style={{ color: getCategoryColor() }}
          >
            {getCategoryIcon()}
            <span className="font-semibold text-white">
              {category.charAt(0).toUpperCase() + category.slice(1)} Analysis
            </span>
          </div>
        </div>

        <motion.p 
          className="text-white/90 text-center text-sm mb-3"
          key={getGuidanceText()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {getGuidanceText()}
        </motion.p>

        <AnimatePresence>
          {!isProcessing && !capturedImage && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex justify-center gap-4 text-xs text-white/70"
            >
              {getTips().map((tip, index) => (
                <motion.span
                  key={tip}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center gap-1"
                >
                  <div 
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: getCategoryColor() }}
                  />
                  {tip}
                </motion.span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
