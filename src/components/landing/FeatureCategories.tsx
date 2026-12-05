
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock, Target, Pill, Brush, Droplets, Scissors } from "lucide-react";
import { CategoryCard } from "@/components/ui/category-card";
import { ProductCategory } from "@/components/reports/types";
import { useNavigate } from "react-router-dom";

export const FeatureCategories = () => {
  const navigate = useNavigate();
  
  const handleCategorySelect = (category: ProductCategory) => {
    navigate("/scan", {
      state: {
        selectedCategory: category
      }
    });
  };
  
  const categories: Array<{
    id: ProductCategory;
    title: string;
    subtitle: string;
    description: string;
    icon: React.ReactNode;
    bgClass: string;
    benefits: string[];
    estimatedTime: string;
    accuracy: string;
    color: string;
  }> = [
    {
      id: "medicine",
      title: "Medicine Analysis",
      subtitle: "AI-Powered Drug Safety",
      description: "Comprehensive medication analysis including safety checks, interactions, and dosage verification",
      icon: <Pill className="w-6 h-6" />,
      bgClass: "bg-gradient-to-br from-purple-50 to-purple-100",
      benefits: ["Drug interactions", "Side effect warnings", "Dosage guidance", "Authenticity check"],
      estimatedTime: "2-3 min",
      accuracy: "98%",
      color: "#8B5CF6"
    },
    {
      id: "cosmetic",
      title: "Cosmetic Analysis",
      subtitle: "Beauty Product Intelligence",
      description: "Evaluate beauty products for harmful ingredients and skin compatibility analysis",
      icon: <Brush className="w-6 h-6" />,
      bgClass: "bg-gradient-to-br from-blue-50 to-blue-100",
      benefits: ["Ingredient safety", "Skin irritant detection", "Clean formula analysis", "Product authenticity"],
      estimatedTime: "1-2 min",
      accuracy: "96%",
      color: "#3B82F6"
    },
    {
      id: "skin",
      title: "Face Analysis",
      subtitle: "Dermatological Assessment",
      description: "Get personalized skincare recommendations based on your skin condition analysis",
      icon: <Droplets className="w-6 h-6" />,
      bgClass: "bg-gradient-to-br from-green-50 to-green-100",
      benefits: ["Hydration assessment", "Texture improvement", "Treatment suggestions", "Personalized routine"],
      estimatedTime: "3-4 min",
      accuracy: "94%",
      color: "#10B981"
    },
    {
      id: "hair",
      title: "Hair Analysis",
      subtitle: "Trichological Evaluation",
      description: "Receive hair health insights and product recommendations for your specific hair type",
      icon: <Scissors className="w-6 h-6" />,
      bgClass: "bg-gradient-to-br from-amber-50 to-amber-100",
      benefits: ["Damage assessment", "Growth recommendations", "Product compatibility", "Scalp health"],
      estimatedTime: "2-3 min",
      accuracy: "95%",
      color: "#F59E0B"
    }
  ];

  return (
    <section className="py-8 md:py-10 bg-gradient-to-br from-neutral-50 to-background">
      <div className="container mx-auto px-4">
        <motion.div 
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-8"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mb-8"
          >
            <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-primary/20 to-primary/30 rounded-2xl flex items-center justify-center shadow-lg">
              <Target className="w-10 h-10 text-primary" />
            </div>
          </motion.div>

          <h2 className="text-4xl md:text-5xl font-bold mb-6 text-foreground">
            Advanced Health Analysis
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed mb-8">
            Get instant, expert-level insights for any health or beauty product with our AI-powered analysis system
          </p>

          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.6 }}
            className="flex flex-wrap justify-center gap-6 text-sm text-muted-foreground"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>AI-Powered Analysis</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>Expert Recommendations</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>Detailed Reports</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>Secure & Private</span>
            </div>
          </motion.div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto">
          {categories.map((category, index) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.15, duration: 0.6 }}
              whileHover={{ y: -8, scale: 1.02 }}
              onClick={() => handleCategorySelect(category.id)}
            >
              <EnhancedLandingCard category={category} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

// Enhanced Landing Card Component
interface EnhancedLandingCardProps {
  category: {
    id: ProductCategory;
    title: string;
    subtitle: string;
    description: string;
    icon: React.ReactNode;
    bgClass: string;
    benefits: string[];
    estimatedTime: string;
    accuracy: string;
    color: string;
  };
}

const EnhancedLandingCard = ({ category }: EnhancedLandingCardProps) => {
  return (
    <motion.div
      className={`
        relative overflow-hidden rounded-3xl p-8 cursor-pointer h-full
        ${category.bgClass}
        border-2 border-border shadow-lg hover:shadow-2xl
        transition-all duration-300 group
        backdrop-blur-sm
      `}
      whileHover={{ 
        boxShadow: `0 25px 50px ${category.color}15`,
        borderColor: `${category.color}30`
      }}
    >
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03]">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, ${category.color} 1px, transparent 0)`,
            backgroundSize: '20px 20px'
          }}
        />
      </div>

      {/* Header */}
      <div className="relative mb-8">
        <motion.div
          whileHover={{ rotate: 10, scale: 1.1 }}
          className="w-16 h-16 mb-6 rounded-2xl flex items-center justify-center shadow-lg"
          style={{ 
            backgroundColor: `${category.color}20`,
            border: `2px solid ${category.color}40`
          }}
        >
          <div style={{ color: category.color }}>
            {category.icon}
          </div>
        </motion.div>
        
        <h3 className="text-2xl font-bold text-foreground mb-2">
          {category.title}
        </h3>
        <p className="text-sm font-medium mb-4" style={{ color: category.color }}>
          {category.subtitle}
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {category.description}
        </p>
      </div>

      {/* Features */}
      <div className="mb-8">
        <h4 className="text-sm font-semibold text-foreground mb-4">Analysis includes:</h4>
        <div className="space-y-3">
          {category.benefits.slice(0, 4).map((benefit, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="flex items-center text-sm text-foreground"
            >
              <CheckCircle2 className="w-4 h-4 mr-3 flex-shrink-0" style={{ color: category.color }} />
              {benefit}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="mb-6 p-4 bg-card/50 backdrop-blur-sm rounded-xl border border-border">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <div 
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: category.color }}
            />
            <span className="text-muted-foreground">Accuracy:</span>
            <span className="font-bold text-foreground">{category.accuracy}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground">{category.estimatedTime}</span>
          </div>
        </div>
      </div>

      {/* CTA */}
      <motion.div 
        className="flex items-center justify-center w-full p-3 rounded-xl font-medium group-hover:gap-3 transition-all"
        style={{ 
          backgroundColor: `${category.color}15`,
          border: `1px solid ${category.color}30`,
          color: category.color
        }}
        whileHover={{ x: 2 }}
      >
        <span>Start Analysis</span>
        <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
      </motion.div>

      {/* Hover Glow Effect */}
      <motion.div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-3xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${category.color}08 0%, transparent 70%)`
        }}
      />
    </motion.div>
  );
};
