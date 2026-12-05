
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useUsageStats } from "@/hooks/useUsageStats";
import { PricingPlan } from "@/consumer/pages/Subscription";
import { Calendar, TrendingUp, Activity, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

interface UsageTrackingProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan?: PricingPlan;
}

export const UsageTracking = ({ open, onOpenChange, currentPlan }: UsageTrackingProps) => {
  const { data: usage, isLoading } = useUsageStats();

  if (isLoading || !usage || !currentPlan) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Usage Overview
            </DialogTitle>
          </DialogHeader>
          <div className="animate-pulse space-y-4 p-6">
            <div className="h-4 bg-gray-200 rounded w-1/3"></div>
            <div className="h-8 bg-gray-200 rounded w-1/2"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const categories = [
    { name: "Medicine", key: "medicine" as const, color: "medicine", used: usage.medicine },
    { name: "Cosmetic", key: "cosmetic" as const, color: "cosmetic", used: usage.cosmetic },
    { name: "Hair", key: "hair" as const, color: "hair", used: usage.hair },
    { name: "Skin", key: "skin" as const, color: "skin", used: usage.skin },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Usage Overview - {currentPlan.name} Plan
          </DialogTitle>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Calendar className="h-4 w-4" />
            Billing Period: {usage.billingPeriodStart.toLocaleDateString()} - {usage.billingPeriodEnd.toLocaleDateString()}
          </div>
        </DialogHeader>
        
        <div className="space-y-6">
          {categories.map((category, index) => {
            const limit = currentPlan.limits[category.key];
            const isUnlimited = limit === -1;
            const usagePercentage = isUnlimited ? 0 : Math.min((category.used / limit) * 100, 100);
            const isNearLimit = usagePercentage > 80;
            const isOverLimit = usagePercentage >= 100;

            return (
              <motion.div
                key={category.key}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="space-y-3"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <h3 className="font-medium text-gray-900">{category.name} Analysis</h3>
                    {isNearLimit && !isUnlimited && (
                      <Badge variant="outline" className="text-amber-600 border-amber-300">
                        <AlertTriangle className="h-3 w-3 mr-1" />
                        Near Limit
                      </Badge>
                    )}
                    {isOverLimit && !isUnlimited && (
                      <Badge variant="outline" className="text-red-600 border-red-300">
                        Limit Reached
                      </Badge>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-semibold">
                      {category.used}
                      {!isUnlimited && <span className="text-gray-500">/{limit}</span>}
                    </span>
                    {isUnlimited && (
                      <Badge className="ml-2 bg-green-100 text-green-800">
                        Unlimited
                      </Badge>
                    )}
                  </div>
                </div>
                
                {!isUnlimited && (
                  <Progress 
                    value={usagePercentage} 
                    className="h-2"
                  />
                )}
                
                <div className="flex justify-between text-sm text-gray-600">
                  <span>
                    {isUnlimited ? "Unlimited usage" : `${limit - category.used} remaining`}
                  </span>
                  {!isUnlimited && (
                    <span>{usagePercentage.toFixed(0)}% used</span>
                  )}
                </div>
              </motion.div>
            );
          })}

          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-4 w-4 text-gray-600" />
              <span className="font-medium text-gray-900">Usage Summary</span>
            </div>
            <p className="text-sm text-gray-600">
              Total analyses this period: {usage.medicine + usage.cosmetic + usage.hair + usage.skin}
            </p>
            {currentPlan.id !== 'premium' && (
              <p className="text-sm text-blue-600 mt-2">
                Upgrade to Premium for unlimited medicine and cosmetic analyses.
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
