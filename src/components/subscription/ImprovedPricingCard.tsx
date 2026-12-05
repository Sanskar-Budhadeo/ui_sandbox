import { motion } from "framer-motion";
import { Check, Star, Sparkles, ArrowRight, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PricingPlan } from "@/consumer/pages/Subscription";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

interface ImprovedPricingCardProps {
  plan: PricingPlan;
  onSelect: () => void;
  delay?: number;
  isProcessing?: boolean;
}

export const ImprovedPricingCard = ({ plan, onSelect, delay = 0, isProcessing = false }: ImprovedPricingCardProps) => {
  const { isMobile } = useMobileDetection();

  const isPremium = plan.popular;
  const isStarter = plan.id === 'starter';
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="h-full"
    >
      <Card 
        className={cn(
          "relative h-full overflow-hidden border-2 transition-all duration-300",
          isPremium 
            ? cn(
                "border-primary shadow-2xl shadow-primary/20 bg-gradient-to-b from-white via-primary/5 to-white",
                !isMobile && "scale-105" // Only scale on desktop
              )
            : "border-border hover:border-primary/30 hover:shadow-lg bg-card"
        )}
      >
        {/* Popular Badge */}
        {isPremium && (
          <div className="absolute top-0 right-0 left-0">
            <div className="h-1 bg-gradient-to-r from-primary via-accent to-primary animate-gradient" />
            <div className="absolute top-2 right-3 md:right-4">
              <Badge className="bg-gradient-to-r from-primary to-accent text-white border-none shadow-lg text-xs">
                <Star className="w-3 h-3 mr-1 fill-current" />
                Most Popular
              </Badge>
            </div>
          </div>
        )}

        {/* Free Trial Badge for Starter */}
        {isStarter && (
          <div className="absolute top-3 right-3 md:top-4 md:right-4">
            <Badge variant="outline" className="border-scoring-excellent text-scoring-excellent text-xs">
              <Zap className="w-3 h-3 mr-1" />
              Free Trial
            </Badge>
          </div>
        )}

        <div className={cn(
          isMobile ? "p-4" : "p-6 md:p-8",
          isPremium && "pt-10"
        )}>
          {/* Plan Name */}
          <div className="mb-4 md:mb-6">
            <h3 className={cn(
              "font-bold text-foreground mb-1 md:mb-2",
              isMobile ? "text-xl" : "text-2xl md:text-3xl"
            )}>
              {plan.name}
            </h3>
            <p className="text-xs md:text-sm text-muted-foreground">
              {plan.description}
            </p>
          </div>

          {/* Price */}
          <div className="mb-4 md:mb-6">
            <div className="flex items-baseline gap-1">
              <span className={cn(
                "font-bold text-foreground",
                isMobile ? "text-3xl" : "text-4xl md:text-5xl"
              )}>
                ₹{plan.price.toLocaleString()}
              </span>
              <span className="text-muted-foreground text-sm">
                {plan.period}
              </span>
            </div>
            {plan.period === '/year' && (
              <p className="text-xs text-scoring-excellent mt-1">
                Save 20% with annual billing
              </p>
            )}
          </div>

          {/* CTA Button */}
          <Button
            onClick={onSelect}
            disabled={isProcessing}
            size={isMobile ? "default" : "lg"}
            className={cn(
              "w-full mb-4 md:mb-6 group",
              isPremium 
                ? "bg-gradient-to-r from-primary to-accent hover:shadow-xl hover:scale-105" 
                : "bg-primary hover:bg-primary/90"
            )}
          >
            {isProcessing ? (
              <>
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full"
                />
                Processing...
              </>
            ) : (
              <>
                {plan.buttonText}
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </Button>

          {/* Features */}
          <div className="space-y-2 md:space-y-3 mb-4 md:mb-6">
            <p className="text-xs md:text-sm font-semibold text-foreground mb-2 md:mb-3">Everything included:</p>
            {plan.features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: delay + 0.1 + index * 0.03 }}
                className="flex items-start gap-2 md:gap-3"
              >
                <div className={cn(
                  "mt-0.5 rounded-full p-0.5 md:p-1 flex-shrink-0",
                  isPremium 
                    ? "bg-gradient-to-r from-primary to-accent" 
                    : "bg-scoring-excellent"
                )}>
                  <Check className="w-2.5 h-2.5 md:w-3 md:h-3 text-white" strokeWidth={3} />
                </div>
                <span className="text-xs md:text-sm text-foreground/80 leading-relaxed">
                  {feature}
                </span>
              </motion.div>
            ))}
          </div>

          {/* Usage Limits */}
          <div className={cn(
            "rounded-lg p-3 md:p-4 border",
            isPremium ? "bg-primary/5 border-primary/20" : "bg-muted/50 border-border"
          )}>
            <p className="text-xs font-semibold text-foreground mb-2 md:mb-3 flex items-center gap-2">
              <Sparkles className="w-3 h-3" />
              Monthly Analysis Limits
            </p>
            <div className="grid grid-cols-2 gap-2 md:gap-3 text-xs">
              {[
                { label: "Medicine", value: plan.limits.medicine },
                { label: "Cosmetic", value: plan.limits.cosmetic },
                { label: "Hair", value: plan.limits.hair },
                { label: "Skin", value: plan.limits.skin }
              ].map((limit, idx) => (
                <div key={idx} className="flex justify-between items-center">
                  <span className="text-muted-foreground">{limit.label}:</span>
                  <span className={cn(
                    "font-semibold",
                    limit.value === -1 ? "text-scoring-excellent" : "text-foreground"
                  )}>
                    {limit.value === -1 ? "Unlimited" : limit.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};
