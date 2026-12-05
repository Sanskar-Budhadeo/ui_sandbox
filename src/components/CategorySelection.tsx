import { motion, type Variants } from "framer-motion";
import { Pill, Scissors, ArrowRight, CheckCircle2, Brush, Droplets, ScanSearch } from "lucide-react";
import { ProductCategory } from "@/components/reports/types";
import { CategorySelectionCard } from "@/components/CategorySelectionCard";

interface CategorySelectionProps {
  onSelect: (category: ProductCategory) => void;
}

export const CategorySelection = ({ onSelect }: CategorySelectionProps) => {
  const categories = [
    {
      id: "medicine" as ProductCategory,
      title: "Medicine Analysis",
      subtitle: "AI-Powered Drug Safety",
      description: "Get comprehensive analysis of your medications including safety checks, drug interactions, dosage verification, and potential side effects.",
      detailedFeatures: [
        "Drug interaction warnings",
        "Dosage recommendations", 
        "Side effect analysis",
        "Authenticity verification"
      ],
      icon: Pill,
      estimatedTime: "2-3 minutes",
      accuracy: "98%",
      color: "#8B5CF6"
    },
    {
      id: "cosmetic" as ProductCategory,
      title: "Cosmetic Analysis",
      subtitle: "Beauty Product Intelligence",
      description: "Analyze cosmetic products for ingredient safety, skin compatibility, and get personalized recommendations based on your skin type.",
      detailedFeatures: [
        "Ingredient safety check",
        "Skin compatibility test",
        "Harmful chemical detection",
        "Product authenticity"
      ],
      icon: Brush,
      estimatedTime: "1-2 minutes",
      accuracy: "96%",
      color: "#3B82F6"
    },
    {
      id: "skin" as ProductCategory,
      title: "Face Analysis",
      subtitle: "Dermatological Assessment",
      description: "Comprehensive skin condition analysis with personalized skincare recommendations and treatment suggestions from dermatology experts.",
      detailedFeatures: [
        "Skin condition assessment",
        "Hydration level analysis",
        "Texture improvement tips",
        "Personalized routine"
      ],
      icon: Droplets,
      estimatedTime: "3-4 minutes",
      accuracy: "94%",
      color: "#10B981"
    },
    {
      id: "hair" as ProductCategory,
      title: "Hair Analysis",
      subtitle: "Trichological Evaluation",
      description: "Detailed hair health assessment including scalp condition, hair texture analysis, and personalized treatment recommendations.",
      detailedFeatures: [
        "Hair health scoring",
        "Scalp condition check",
        "Growth cycle analysis",
        "Treatment recommendations"
      ],
      icon: Scissors,
      estimatedTime: "2-3 minutes",
      accuracy: "95%",
      color: "#F59E0B"
    },
  ];

  const container: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.1
      },
    },
  };

  const item: Variants = {
    hidden: { opacity: 0, y: 30, scale: 0.9 },
    show: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 15
      }
    },
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center pt-14 pb-20 bg-gradient-to-br from-gray-50 via-white to-gray-100">
      <div className="container max-w-4xl mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-center mb-12"
        >
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-6"
          >
            <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-medicine-primary to-cosmetic-primary rounded-2xl flex items-center justify-center shadow-lg">
              <ScanSearch className="w-10 h-10 text-white" />
            </div>
          </motion.div>
          
          <h1 className="text-4xl md:text-5xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-gray-800 via-gray-700 to-gray-600">
            What would you like to analyze?
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Choose a category below to begin your personalized analysis journey with AI-powered insights and expert recommendations.
          </p>
          
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="mt-8 flex flex-wrap justify-center gap-4 text-sm text-gray-500"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span>AI-Powered Analysis</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span>Expert Recommendations</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span>Detailed Reports</span>
            </div>
          </motion.div>
        </motion.div>

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {categories.map((category) => (
            <motion.div
              key={category.id}
              variants={item}
              whileHover={{ y: -8, scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <EnhancedCategoryCard
                category={category}
                onClick={() => onSelect(category.id)}
              />
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="text-center mt-12"
        >
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 shadow-sm border border-gray-100">
            <p className="text-sm text-gray-600 mb-2">
              🔒 Your privacy is protected. All analyses are secure and confidential.
            </p>
            <p className="text-xs text-gray-500">
              Powered by advanced AI technology for accurate, reliable results
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

// Enhanced Category Card Component
interface EnhancedCategoryCardProps {
  category: {
    id: ProductCategory;
    title: string;
    subtitle: string;
    description: string;
    detailedFeatures: string[];
    icon: any;
    estimatedTime: string;
    accuracy: string;
    color: string;
  };
  onClick: () => void;
}

const EnhancedCategoryCard = ({ category, onClick }: EnhancedCategoryCardProps) => {
  const getCategoryGradient = () => {
    switch (category.id) {
      case "medicine":
        return "bg-gradient-to-br from-medicine-light via-white to-medicine-light/50";
      case "cosmetic":
        return "bg-gradient-to-br from-cosmetic-light via-white to-cosmetic-light/50";
      case "skin":
        return "bg-gradient-to-br from-skin-light via-white to-skin-light/50";
      case "hair":
        return "bg-gradient-to-br from-hair-light via-white to-hair-light/50";
      default:
        return "bg-gradient-to-br from-gray-50 via-white to-gray-100";
    }
  };

  return (
    <motion.div
      className={`
        relative overflow-hidden rounded-3xl p-6 cursor-pointer
        ${getCategoryGradient()}
        border-2 border-gray-100/50 shadow-lg hover:shadow-xl
        transition-all duration-300 group
      `}
      onClick={onClick}
      whileHover={{ boxShadow: `0 20px 40px ${category.color}20` }}
    >
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.02]">
        <div className="absolute inset-0 bg-pattern-dots" />
      </div>

      {/* Header */}
      <div className="relative flex items-start justify-between mb-4">
        <div className="flex items-center gap-4">
          <motion.div
            whileHover={{ rotate: 10, scale: 1.1 }}
            className="flex-shrink-0"
          >
            <div 
              className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-md"
              style={{ 
                backgroundColor: `${category.color}15`,
                border: `2px solid ${category.color}30`
              }}
            >
              <category.icon 
                size={32} 
                style={{ color: category.color }}
              />
            </div>
          </motion.div>
          
          <div>
            <h3 className="text-2xl font-bold text-gray-900 mb-1">
              {category.title}
            </h3>
            <p className="text-sm font-medium text-gray-600">
              {category.subtitle}
            </p>
          </div>
        </div>

        <motion.div
          className="flex items-center text-gray-400 group-hover:text-gray-600 transition-colors"
          whileHover={{ x: 4 }}
        >
          <ArrowRight size={20} />
        </motion.div>
      </div>

      {/* Description */}
      <p className="text-gray-700 text-sm leading-relaxed mb-6">
        {category.description}
      </p>

      {/* Features */}
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-gray-800 mb-3">Analysis includes:</h4>
        <div className="grid grid-cols-2 gap-2">
          {category.detailedFeatures.map((feature, index) => (
            <motion.div
              key={feature}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="flex items-center text-xs text-gray-600"
            >
              <CheckCircle2 className="w-3 h-3 mr-2 flex-shrink-0" style={{ color: category.color }} />
              {feature}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200/50">
        <div className="flex gap-4 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span>{category.accuracy} accurate</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
            <span>{category.estimatedTime}</span>
          </div>
        </div>
        
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="px-4 py-2 rounded-xl text-xs font-medium text-white shadow-sm transition-all"
          style={{ backgroundColor: category.color }}
        >
          Start Analysis
        </motion.button>
      </div>

      {/* Hover Glow Effect */}
      <motion.div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${category.color}08 0%, transparent 70%)`
        }}
      />
    </motion.div>
  );
};
