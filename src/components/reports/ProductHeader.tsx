
import { Badge } from "@/components/ui/badge";
import { Pill, Droplets, Scissors, Calendar, CheckCircle, Star, Brush } from "lucide-react";
import { ProductCategory } from "./types";
import { motion } from "framer-motion";

interface ProductHeaderProps {
  productName: string;
  category: ProductCategory;
  imageUrl: string | null;
}

export const ProductHeader = ({ productName, category, imageUrl }: ProductHeaderProps) => {
  const getIcon = () => {
    switch (category) {
      case "medicine":
        return Pill;
      case "hair":
        return Scissors;
      case "skin":
        return Droplets;
      case "cosmetic":
        return Brush;
      default:
        return Droplets;
    }
  };
  
  const Icon = getIcon();
  
  // Get category-specific styles
  const getCategoryStyles = () => {
    switch (category) {
      case "medicine":
        return {
          bg: "bg-gradient-to-br from-medicine-light to-purple-50",
          border: "border-medicine-primary/30",
          text: "text-medicine-primary",
          accent: "bg-medicine-primary",
          iconBg: "bg-medicine-primary/10"
        };
      case "cosmetic":
        return {
          bg: "bg-gradient-to-br from-cosmetic-light to-blue-50",
          border: "border-cosmetic-primary/30",
          text: "text-cosmetic-primary",
          accent: "bg-cosmetic-primary",
          iconBg: "bg-cosmetic-primary/10"
        };
      case "skin":
        return {
          bg: "bg-gradient-to-br from-skin-light to-green-50",
          border: "border-skin-primary/30",
          text: "text-skin-primary",
          accent: "bg-skin-primary",
          iconBg: "bg-skin-primary/10"
        };
      case "hair":
        return {
          bg: "bg-gradient-to-br from-hair-light to-amber-50",
          border: "border-hair-primary/30",
          text: "text-hair-primary",
          accent: "bg-hair-primary",
          iconBg: "bg-hair-primary/10"
        };
      default:
        return {
          bg: "bg-gradient-to-br from-neutral-light to-gray-50",
          border: "border-neutral-dark/30",
          text: "text-gray-700",
          accent: "bg-gray-600",
          iconBg: "bg-gray-100"
        };
    }
  };
  
  const styles = getCategoryStyles();
  
  // Extract just the date part if productName contains redundant category info
  const cleanProductName = productName.replace(/^(Hair Analysis|Skin Analysis|Medicine Analysis|Cosmetic Analysis)\s*\(?/, '').replace(/\)?$/, '');
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={`rounded-xl border-2 ${styles.border} ${styles.bg} p-2 sm:p-3 shadow-lg backdrop-blur-sm w-full max-w-full overflow-hidden`}
    >
      <div className="flex flex-col sm:flex-row items-start gap-2 sm:gap-3 w-full">
        {/* Smaller Image Container */}
        <motion.div 
          initial={{ scale: 0.9 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, duration: 0.3 }}
          className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden flex-shrink-0 border-2 ${styles.border} shadow-md bg-white mx-auto sm:mx-0`}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={productName}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className={`w-full h-full flex items-center justify-center ${styles.iconBg}`}>
              <Icon className={`w-4 h-4 sm:w-6 sm:h-6 ${styles.text}`} />
            </div>
          )}
          
          {/* Category Badge Overlay */}
          <div className="absolute top-0.5 right-0.5">
            <Badge 
              variant="secondary" 
              className={`${styles.accent} text-white border-0 shadow-sm capitalize font-medium text-xs px-1 py-0.5`}
            >
              {category}
            </Badge>
          </div>
        </motion.div>
        
        {/* Compact Content Section */}
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="flex-1 space-y-1 w-full min-w-0"
        >
          {/* Title and Date */}
          <div className="space-y-0.5 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-xs text-gray-600">
              <Calendar className="w-3 h-3 flex-shrink-0" />
              <span>Analysis Date</span>
            </div>
            <h1 className={`text-base sm:text-lg font-bold ${styles.text} leading-tight break-words`}>
              {cleanProductName || `${category.charAt(0).toUpperCase() + category.slice(1)} Analysis`}
            </h1>
          </div>
          
          {/* Compact Status Badges */}
          <div className="flex flex-wrap justify-center sm:justify-start gap-1">
            <Badge 
              variant="outline" 
              className="bg-green-50 text-green-700 border-green-200 hover:bg-green-100 transition-colors text-xs px-1.5 py-0.5"
            >
              <CheckCircle className="w-2 h-2 mr-1" />
              Verified
            </Badge>
            <Badge 
              variant="outline" 
              className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 transition-colors text-xs px-1.5 py-0.5"
            >
              <Star className="w-2 h-2 mr-1" />
              Analyzed
            </Badge>
          </div>
          
          {/* Compact Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 w-full max-w-full">
            <div className="text-center p-1 bg-white/60 rounded-md backdrop-blur-sm border border-white/40 min-w-0">
              <div className={`text-xs font-bold ${styles.text} truncate`}>98%</div>
              <div className="text-xs text-gray-600 truncate">Accuracy</div>
            </div>
            <div className="text-center p-1 bg-white/60 rounded-md backdrop-blur-sm border border-white/40 min-w-0">
              <div className={`text-xs font-bold ${styles.text} truncate`}>A+</div>
              <div className="text-xs text-gray-600 truncate">Grade</div>
            </div>
            <div className="text-center p-1 bg-white/60 rounded-md backdrop-blur-sm border border-white/40 min-w-0">
              <div className={`text-xs font-bold ${styles.text} truncate`}>12</div>
              <div className="text-xs text-gray-600 truncate">Insights</div>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
