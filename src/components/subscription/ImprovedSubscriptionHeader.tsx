import { motion } from "framer-motion";
import { Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface ImprovedSubscriptionHeaderProps {
  billingCycle: 'monthly' | 'yearly';
  setBillingCycle: (cycle: 'monthly' | 'yearly') => void;
}

export const ImprovedSubscriptionHeader = ({ billingCycle, setBillingCycle }: ImprovedSubscriptionHeaderProps) => {
  const { isMobile } = useMobileDetection();

  return (
    <div className="text-center space-y-4 md:space-y-8">
      {/* Badge */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex justify-center"
      >
        <Badge className="bg-gradient-to-r from-primary to-accent text-white border-none px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm">
          <Sparkles className="w-3 h-3 mr-1.5 md:mr-2" />
          First Scan Completely Free
        </Badge>
      </motion.div>

      {/* Main Heading */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="space-y-2 md:space-y-4"
      >
        <h1 className={isMobile ? "text-2xl font-bold" : "text-4xl md:text-6xl lg:text-7xl font-bold"}>
          <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient">
            Invest in Your Health
          </span>
        </h1>
        <p className={`text-muted-foreground max-w-3xl mx-auto leading-relaxed ${isMobile ? 'text-sm px-2' : 'text-lg md:text-xl'}`}>
          Choose the perfect plan for your wellness journey. Start with a free scan, upgrade anytime.
        </p>
      </motion.div>

      {/* Billing Toggle */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="inline-flex items-center gap-2 md:gap-3 p-1 rounded-full bg-muted"
      >
        <Button
          variant={billingCycle === 'monthly' ? 'default' : 'ghost'}
          size={isMobile ? 'sm' : 'sm'}
          onClick={() => setBillingCycle('monthly')}
          className={`rounded-full ${isMobile ? 'px-3 h-8 text-xs' : ''} ${billingCycle === 'monthly' ? '' : 'text-muted-foreground hover:text-foreground'}`}
        >
          Monthly
        </Button>
        <Button
          variant={billingCycle === 'yearly' ? 'default' : 'ghost'}
          size={isMobile ? 'sm' : 'sm'}
          onClick={() => setBillingCycle('yearly')}
          className={`rounded-full ${isMobile ? 'px-3 h-8 text-xs' : ''} ${billingCycle === 'yearly' ? '' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <div className="flex items-center gap-1 md:gap-2">
            Yearly
            {billingCycle === 'yearly' && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="inline-flex items-center gap-0.5 md:gap-1 text-xs"
              >
                <Zap className="w-3 h-3" />
                {!isMobile && "Save "}20%
              </motion.span>
            )}
          </div>
        </Button>
      </motion.div>
    </div>
  );
};
