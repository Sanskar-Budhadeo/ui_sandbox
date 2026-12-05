
import { motion } from "framer-motion";
import { Shield, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SubscriptionHeaderProps {
  billingCycle: 'monthly' | 'yearly';
  setBillingCycle: (cycle: 'monthly' | 'yearly') => void;
}

export const SubscriptionHeader = ({ billingCycle, setBillingCycle }: SubscriptionHeaderProps) => {
  return (
    <div className="text-center space-y-8">
      {/* Main heading */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="space-y-4"
      >
        <h1 className="text-4xl md:text-6xl font-bold bg-gradient-to-r from-medicine-primary via-cosmetic-primary to-skin-primary bg-clip-text text-transparent">
          Choose Your Health Journey
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Start with your first scan completely free, then choose the plan that fits your health and wellness needs
        </p>
      </motion.div>

      {/* Trust indicators */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="flex justify-center items-center gap-8 text-sm text-gray-600"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-green-500" />
          <span>First scan free</span>
        </div>
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-500" />
          <span>Cancel anytime</span>
        </div>
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-purple-500" />
          <span>14-day trial</span>
        </div>
      </motion.div>

      {/* Billing toggle */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="flex items-center justify-center gap-4"
      >
        <span className={`text-sm ${billingCycle === 'monthly' ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
          Monthly
        </span>
        <div className="relative">
          <Button
            variant="outline"
            onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
            className={`relative w-16 h-8 rounded-full transition-all duration-300 ${
              billingCycle === 'yearly' 
                ? 'bg-gradient-to-r from-medicine-primary to-cosmetic-primary border-none' 
                : 'bg-gray-200 border-gray-300'
            }`}
          >
            <div className={`absolute w-6 h-6 bg-white rounded-full shadow-md transition-transform duration-300 ${
              billingCycle === 'yearly' ? 'transform translate-x-4' : 'transform translate-x-0'
            }`} />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm ${billingCycle === 'yearly' ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
            Yearly
          </span>
          {billingCycle === 'yearly' && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="bg-gradient-to-r from-skin-primary to-hair-primary text-white text-xs px-2 py-1 rounded-full font-medium"
            >
              Save 20%
            </motion.span>
          )}
        </div>
      </motion.div>
    </div>
  );
};
