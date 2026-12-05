
import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";
import { ScanIllustration } from "@/components/landing/illustrations/ScanIllustration";

interface ScanBackgroundProps {
  category?: ProductCategory;
}

export const ScanBackground = ({ category = "neutral" }: ScanBackgroundProps) => {
  // Get category-specific colors
  const getCategoryColors = () => {
    switch (category) {
      case "medicine":
        return { primary: "medicine-primary", light: "medicine-light", dark: "medicine-dark" };
      case "cosmetic":
        return { primary: "cosmetic-primary", light: "cosmetic-light", dark: "cosmetic-dark" };
      case "skin":
        return { primary: "skin-primary", light: "skin-light", dark: "skin-dark" };
      case "hair":
        return { primary: "hair-primary", light: "hair-light", dark: "hair-dark" };
      default:
        return { primary: "neutral-primary", light: "neutral-light", dark: "neutral-dark" };
    }
  };

  const colors = getCategoryColors();
  
  const bubbleVariants = {
    initial: {
      opacity: 0,
      scale: 0.5,
    },
    animate: (i: number) => ({
      opacity: 0.6,
      scale: 1,
      transition: {
        delay: i * 0.15,
        duration: 0.8,
        repeat: Infinity,
        repeatType: "reverse" as const,
        repeatDelay: Math.random() * 2,
      },
    }),
  };

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* Gradient background based on category */}
      <div className={`absolute inset-0 bg-${category}-gradient opacity-30`} />
      
      {/* Mesh gradient overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-white/5 to-white/20 opacity-70" />
      
      {/* Grid pattern */}
      <div 
        className="absolute inset-0 opacity-10" 
        style={{ 
          backgroundImage: `linear-gradient(to right, ${`var(--${colors.primary})`} 1px, transparent 1px), 
                            linear-gradient(to bottom, ${`var(--${colors.primary})`} 1px, transparent 1px)`,
          backgroundSize: '20px 20px' 
        }} 
      />
      
      {/* Central glow */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div 
          className={`w-96 h-96 rounded-full blur-3xl bg-${colors.primary}/30 opacity-70`}
          animate={{ 
            scale: [1, 1.1, 1], 
            opacity: [0.5, 0.7, 0.5] 
          }}
          transition={{ 
            duration: 10, 
            repeat: Infinity,
            ease: "easeInOut" 
          }}
        />
      </div>
      
      {/* Animated bubbles with category colors */}
      {[...Array(8)].map((_, i) => {
        const size = Math.random() * 100 + 60;
        const xPos = Math.random() * 100;
        const yPos = Math.random() * 100;
        
        return (
          <motion.div
            key={`bubble-${i}`}
            className={`absolute rounded-full bg-${colors.light} blur-md`}
            style={{
              width: size,
              height: size,
              left: `${xPos}%`,
              top: `${yPos}%`,
            }}
            custom={i}
            variants={bubbleVariants}
            initial="initial"
            animate="animate"
          />
        );
      })}
      
      {/* Decorative elements */}
      <motion.div 
        className={`absolute bottom-10 left-10 w-36 h-36 rounded-lg rotate-12 bg-${colors.light} opacity-30`}
        animate={{ rotate: [12, 15, 12], y: [0, -10, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
      
      <motion.div 
        className={`absolute top-20 right-20 w-24 h-24 rounded-full bg-${colors.primary} opacity-10`}
        animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Scan frame guide - only show when a category is selected */}
      {category !== "neutral" && (
        <div className="absolute inset-0 flex items-center justify-center opacity-40 pointer-events-none">
          <motion.div 
            className="w-3/4 h-2/5 border-2 border-dashed border-white/70 rounded-2xl"
            animate={{ 
              boxShadow: ["0 0 0 rgba(255,255,255,0)", "0 0 10px rgba(255,255,255,0.3)", "0 0 0 rgba(255,255,255,0)"]
            }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>
      )}
    </div>
  );
};
