import { motion } from "framer-motion";
import { Shield, Lock, Zap, Award, Users, TrendingUp } from "lucide-react";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

export const TrustIndicators = () => {
  const { isMobile } = useMobileDetection();

  const indicators = [
    {
      icon: Shield,
      text: "100% Secure",
      subtext: "Bank-level encryption"
    },
    {
      icon: Users,
      text: "50,000+ Users",
      subtext: "Trust Medikno"
    },
    {
      icon: Award,
      text: "4.9/5 Rating",
      subtext: "From 10k+ reviews"
    },
    {
      icon: Lock,
      text: "Privacy First",
      subtext: "Your data is yours"
    },
    {
      icon: Zap,
      text: "Instant Access",
      subtext: "Start immediately"
    },
    {
      icon: TrendingUp,
      text: "30-Day Guarantee",
      subtext: "Money-back promise"
    }
  ];

  if (isMobile) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="overflow-x-auto -mx-4 px-4 scrollbar-hide"
      >
        <div className="flex gap-4 pb-2" style={{ minWidth: 'max-content' }}>
          {indicators.map((indicator, index) => {
            const Icon = indicator.icon;
            return (
              <motion.div
                key={indicator.text}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                className="flex flex-col items-center text-center min-w-[80px]"
              >
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-1.5">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <p className="font-semibold text-xs text-foreground whitespace-nowrap">{indicator.text}</p>
                <p className="text-[10px] text-muted-foreground whitespace-nowrap">{indicator.subtext}</p>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2 }}
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 md:gap-6"
    >
      {indicators.map((indicator, index) => {
        const Icon = indicator.icon;
        return (
          <motion.div
            key={indicator.text}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className="text-center space-y-2"
          >
            <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
              <Icon className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-sm text-foreground">{indicator.text}</p>
              <p className="text-xs text-muted-foreground">{indicator.subtext}</p>
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
};
