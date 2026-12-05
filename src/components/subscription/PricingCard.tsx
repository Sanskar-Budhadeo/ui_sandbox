
import { motion, type MotionProps } from "framer-motion";
import { Check, Star, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PricingPlan } from "@/consumer/pages/Subscription";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface PricingCardProps {
  plan: PricingPlan;
  onSelect: () => void;
  delay?: number;
  isProcessing?: boolean;
}

export const PricingCard = ({ plan, onSelect, delay = 0, isProcessing = false }: PricingCardProps) => {
  const { isMobile } = useMobileDetection();
  
  const getColorClasses = (color: string) => {
    switch (color) {
      case 'medicine':
        return {
          gradient: 'from-medicine-primary to-purple-400',
          border: 'border-medicine-primary/20',
          bg: 'bg-medicine-light/30',
          button: 'bg-medicine-primary hover:bg-medicine-primary/90'
        };
      case 'cosmetic':
        return {
          gradient: 'from-cosmetic-primary to-blue-400',
          border: 'border-cosmetic-primary/20',
          bg: 'bg-cosmetic-light/30',
          button: 'bg-cosmetic-primary hover:bg-cosmetic-primary/90'
        };
      case 'skin':
        return {
          gradient: 'from-skin-primary to-green-400',
          border: 'border-skin-primary/20',
          bg: 'bg-skin-light/30',
          button: 'bg-skin-primary hover:bg-skin-primary/90'
        };
      default:
        return {
          gradient: 'from-gray-500 to-gray-400',
          border: 'border-gray-200',
          bg: 'bg-gray-50',
          button: 'bg-gray-500 hover:bg-gray-600'
        };
    }
  };

  const colors = getColorClasses(plan.color);

  // Define motion props conditionally based on mobile detection
  const motionProps: MotionProps = isMobile ? {
    initial: { opacity: 0, y: 20, scale: 0.95 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: 0.6, delay, ease: "easeOut" }
  } : {
    initial: { opacity: 0, y: 20, scale: 0.95 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: 0.6, delay, ease: "easeOut" },
    whileHover: { y: -5, scale: 1.02 }
  };

  return (
    <motion.div
      {...motionProps}
      className={`relative w-full ${isMobile ? 'touch-none select-none' : ''}`}
    >
      <Card className={`glass-card ${colors.border} ${colors.bg} h-full relative overflow-hidden group ${isMobile ? 'touch-none select-none' : ''}`}>
        {/* Popular badge */}
        {plan.popular && (
          <div className={`absolute ${isMobile ? 'top-2 right-2' : 'top-4 right-4'} z-10`}>
            <Badge className={`bg-gradient-to-r ${colors.gradient} text-white shadow-lg ${isMobile ? 'text-xs px-2 py-1' : 'text-xs px-2 py-1'}`}>
              <Star className={`${isMobile ? 'w-2.5 h-2.5 mr-1' : 'w-3 h-3 mr-1'}`} />
              {isMobile ? 'Popular' : 'Most Popular'}
            </Badge>
          </div>
        )}

        {/* Background decoration */}
        <div className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} opacity-5 ${isMobile ? '' : 'group-hover:opacity-10'} transition-opacity duration-300`} />

        <CardHeader className={`text-center relative z-10 ${isMobile ? 'px-4 py-4 pb-3' : 'px-4 py-6 pb-6'}`}>
          <h3 className={`${isMobile ? 'text-lg' : 'text-xl md:text-2xl'} font-bold text-gray-900 mb-2`}>{plan.name}</h3>
          <p className={`text-gray-600 mb-4 ${isMobile ? 'text-sm leading-tight' : 'text-sm md:text-base'}`}>{plan.description}</p>
          
          <div className="flex items-baseline justify-center">
            <span className={`${isMobile ? 'text-2xl' : 'text-3xl md:text-4xl'} font-bold text-gray-900`}>₹{plan.price}</span>
            <span className="text-gray-500 ml-1 text-sm">{plan.period}</span>
          </div>
        </CardHeader>

        <CardContent className={`relative z-10 ${isMobile ? 'px-4 pb-4' : 'px-4 pb-6'}`}>
          {/* Features list */}
          <ul className={`${isMobile ? 'space-y-2 mb-4' : 'space-y-2 md:space-y-3 mb-6'}`}>
            {plan.features.map((feature, index) => (
              <motion.li
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: delay + 0.1 + index * 0.05 }}
                className={`flex items-start gap-2 ${isMobile ? '' : 'md:gap-3'}`}
              >
                <div className={`bg-gradient-to-r ${colors.gradient} p-1 rounded-full mt-0.5 flex-shrink-0`}>
                  <Check className={`${isMobile ? 'w-2.5 h-2.5' : 'w-2.5 h-2.5 md:w-3 md:h-3'} text-white`} />
                </div>
                <span className={`text-gray-700 ${isMobile ? 'text-xs leading-tight' : 'text-xs md:text-sm leading-tight'}`}>{feature}</span>
              </motion.li>
            ))}
          </ul>

          {/* Limits display */}
          <div className={`bg-white/50 rounded-lg ${isMobile ? 'p-3 mb-4' : 'p-3 md:p-4 mb-6'}`}>
            <h4 className={`font-semibold text-gray-900 ${isMobile ? 'mb-2 text-sm' : 'mb-2 md:mb-3 text-sm md:text-base'}`}>Monthly Limits</h4>
            <div className={`${isMobile ? 'grid grid-cols-1 gap-1.5 text-xs' : 'grid grid-cols-2 gap-2 md:gap-3 text-xs md:text-sm'}`}>
              <div className={isMobile ? 'flex justify-between' : ''}>
                <span className="text-gray-600">Medicine:</span>
                <span className="font-medium ml-1">
                  {plan.limits.medicine === -1 ? 'Unlimited' : plan.limits.medicine}
                </span>
              </div>
              <div className={isMobile ? 'flex justify-between' : ''}>
                <span className="text-gray-600">Cosmetic:</span>
                <span className="font-medium ml-1">
                  {plan.limits.cosmetic === -1 ? 'Unlimited' : plan.limits.cosmetic}
                </span>
              </div>
              <div className={isMobile ? 'flex justify-between' : ''}>
                <span className="text-gray-600">Hair:</span>
                <span className="font-medium ml-1">{plan.limits.hair}</span>
              </div>
              <div className={isMobile ? 'flex justify-between' : ''}>
                <span className="text-gray-600">Skin:</span>
                <span className="font-medium ml-1">{plan.limits.skin}</span>
              </div>
            </div>
          </div>

          {/* CTA Button */}
          <Button
            onClick={onSelect}
            disabled={isProcessing}
            className={`w-full ${colors.button} text-white shadow-lg ${isMobile ? 'py-3 text-sm' : 'hover:shadow-xl transition-all duration-300 transform hover:scale-105 text-sm md:text-base py-2 md:py-3'} disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none ${isMobile ? 'touch-none select-none' : ''}`}
            size="lg"
          >
            {isProcessing ? (
              <>
                <Loader2 className={`${isMobile ? 'w-4 h-4 mr-2' : 'w-4 h-4 mr-2'} animate-spin`} />
                Processing...
              </>
            ) : (
              plan.buttonText
            )}
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
};
