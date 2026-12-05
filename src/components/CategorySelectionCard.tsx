
import { motion } from "framer-motion";
import { LucideIcon, ArrowRight, CheckCircle2 } from "lucide-react";
import { ProductCategory } from "@/components/reports/types";

interface CategorySelectionCardProps {
  category: ProductCategory;
  title: string;
  description: string;
  icon: LucideIcon;
  isSelected?: boolean;
  onClick: () => void;
  features?: string[];
  subtitle?: string;
  estimatedTime?: string;
  accuracy?: string;
}

export const CategorySelectionCard = ({
  category,
  title,
  description,
  icon: Icon,
  isSelected = false,
  onClick,
  features = [],
  subtitle = "",
  estimatedTime = "2-3 min",
  accuracy = "95%"
}: CategorySelectionCardProps) => {
  const getCategoryColors = () => {
    switch (category) {
      case "medicine":
        return {
          bg: "bg-medicine-light",
          border: "border-medicine-primary",
          icon: "#8B5CF6",
          gradient: "from-medicine-light via-white to-medicine-light/50"
        };
      case "cosmetic":
        return {
          bg: "bg-cosmetic-light",
          border: "border-cosmetic-primary",
          icon: "#3B82F6",
          gradient: "from-cosmetic-light via-white to-cosmetic-light/50"
        };
      case "skin":
        return {
          bg: "bg-skin-light",
          border: "border-skin-primary",
          icon: "#10B981",
          gradient: "from-skin-light via-white to-skin-light/50"
        };
      case "hair":
        return {
          bg: "bg-hair-light",
          border: "border-hair-primary",
          icon: "#F59E0B",
          gradient: "from-hair-light via-white to-hair-light/50"
        };
      default:
        return {
          bg: "bg-gray-50",
          border: "border-gray-200",
          icon: "#6B7280",
          gradient: "from-gray-50 via-white to-gray-100"
        };
    }
  };

  const colors = getCategoryColors();

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -4 }}
      whileTap={{ scale: 0.98 }}
      className="w-full cursor-pointer group"
      onClick={onClick}
    >
      <div
        className={`
          relative overflow-hidden rounded-3xl border-2 transition-all duration-300 p-6
          ${isSelected ? 'shadow-xl border-opacity-100' : 'shadow-lg border-opacity-30 hover:border-opacity-60'}
          bg-gradient-to-br ${colors.gradient}
          hover:shadow-xl
        `}
        style={{
          borderColor: isSelected ? colors.icon : `${colors.icon}30`
        }}
      >
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-[0.02]">
          <div className="absolute inset-0 bg-pattern-dots" />
        </div>

        {/* Header Section */}
        <div className="relative flex items-start justify-between mb-4">
          <div className="flex items-center gap-4">
            {/* Enhanced Icon Container */}
            <motion.div
              whileHover={{ rotate: 8, scale: 1.1 }}
              className="flex-shrink-0"
            >
              <div 
                className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-md transition-all duration-300"
                style={{ 
                  backgroundColor: `${colors.icon}15`,
                  border: `2px solid ${colors.icon}30`
                }}
              >
                <Icon 
                  size={32} 
                  style={{ color: colors.icon }}
                />
              </div>
            </motion.div>

            {/* Title and Subtitle */}
            <div className="flex-1 min-w-0">
              <h3 className="text-xl font-bold text-gray-900 mb-1">
                {title}
              </h3>
              {subtitle && (
                <p className="text-sm font-medium text-gray-600 mb-2">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Arrow Icon */}
          <motion.div
            className="flex-shrink-0 text-gray-400 group-hover:text-gray-600 transition-colors"
            whileHover={{ x: 4 }}
          >
            <ArrowRight size={20} />
          </motion.div>
        </div>

        {/* Description */}
        <p className="text-gray-700 text-sm leading-relaxed mb-4">
          {description}
        </p>

        {/* Features List */}
        {features.length > 0 && (
          <div className="mb-4">
            <div className="grid grid-cols-1 gap-1">
              {features.slice(0, 3).map((feature, index) => (
                <motion.div
                  key={feature}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center text-xs text-gray-600"
                >
                  <CheckCircle2 className="w-3 h-3 mr-2 flex-shrink-0" style={{ color: colors.icon }} />
                  {feature}
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Stats Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-200/50">
          <div className="flex gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <div 
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: colors.icon }}
              />
              <span>{accuracy} accurate</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-blue-500" />
              <span>{estimatedTime}</span>
            </div>
          </div>
          
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-3 py-1 rounded-lg text-xs font-medium text-white shadow-sm"
            style={{ backgroundColor: colors.icon }}
          >
            Start
          </motion.div>
        </div>

        {/* Selection Indicator */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: isSelected ? 1 : 0 }}
          className="absolute top-4 right-4"
        >
          <div 
            className="w-6 h-6 rounded-full flex items-center justify-center shadow-sm"
            style={{ backgroundColor: colors.icon }}
          >
            <CheckCircle2 className="w-4 h-4 text-white" />
          </div>
        </motion.div>

        {/* Bottom Accent Bar */}
        <motion.div
          className="absolute bottom-0 left-0 right-0 h-1 rounded-b-3xl"
          style={{ backgroundColor: colors.icon }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: isSelected ? 1 : 0 }}
          transition={{ duration: 0.3 }}
        />

        {/* Hover Glow Effect */}
        <motion.div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-3xl"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${colors.icon}08 0%, transparent 70%)`
          }}
        />
      </div>
    </motion.div>
  );
};
