import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";

interface CategoryFrameGuideProps {
  category: ProductCategory;
  isActive: boolean;
}

export const CategoryFrameGuide = ({ category, isActive }: CategoryFrameGuideProps) => {
  const getCategoryColor = () => {
    switch (category) {
      case "medicine": return "#8B5CF6";
      case "cosmetic": return "#3B82F6";
      case "skin": return "#10B981";
      case "hair": return "#F59E0B";
      default: return "#ffffff";
    }
  };

  const getFrameStyle = () => {
    switch (category) {
      case "skin":
        return "w-72 h-96"; // Fixed dimensions for consistent face frame alignment
      default:
        return "w-4/5 h-4/5 rounded-3xl"; // Same as hair - large rounded for all other categories
    }
  };

  const categoryColor = getCategoryColor();

  return (
    <div className="absolute inset-0 pointer-events-none">
      {/* Outer blur overlay that covers everything except the frame area */}
      <div 
        className="absolute inset-0 backdrop-blur-sm bg-black/10"
        style={{
          maskImage: `radial-gradient(ellipse at center, transparent 35%, black 45%)`,
          WebkitMaskImage: `radial-gradient(ellipse at center, transparent 35%, black 45%)`,
        }}
      />
      
      {/* Frame guide */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div 
          className={`relative ${getFrameStyle()} ${category === "skin" ? "rounded-full" : "max-w-2xl"}`}
          animate={isActive ? { 
            boxShadow: [
              `0 0 0 2px ${categoryColor}40`,
              `0 0 20px 4px ${categoryColor}60`,
              `0 0 0 2px ${categoryColor}40`
            ]
          } : {}}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <div 
            className="absolute inset-0 border-2 bg-transparent"
            style={{ 
              borderColor: categoryColor,
              borderRadius: category === "skin" ? "50%" : "1.5rem"
            }}
          >
            {/* Corner markers for non-circular frames */}
            {category !== "skin" && (
              <>
                <div 
                  className="absolute top-0 left-0 w-8 h-8 border-l-4 border-t-4 rounded-tl-2xl"
                  style={{ borderColor: categoryColor }}
                />
                <div 
                  className="absolute top-0 right-0 w-8 h-8 border-r-4 border-t-4 rounded-tr-2xl"
                  style={{ borderColor: categoryColor }}
                />
                <div 
                  className="absolute bottom-0 left-0 w-8 h-8 border-l-4 border-b-4 rounded-bl-2xl"
                  style={{ borderColor: categoryColor }}
                />
                <div 
                  className="absolute bottom-0 right-0 w-8 h-8 border-r-4 border-b-4 rounded-br-2xl"
                  style={{ borderColor: categoryColor }}
                />
              </>
            )}

            {/* Center crosshair for precise positioning */}
            <div className="absolute inset-0 flex items-center justify-center">
              <motion.div
                animate={{ opacity: [0.3, 0.8, 0.3] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="relative"
              >
                <div 
                  className="w-6 h-0.5"
                  style={{ backgroundColor: categoryColor }}
                />
                <div 
                  className="h-6 w-0.5 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
                  style={{ backgroundColor: categoryColor }}
                />
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};