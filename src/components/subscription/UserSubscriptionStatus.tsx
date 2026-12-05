import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Calendar, CreditCard, Check, AlertCircle, Activity, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { BillingManagement } from "./BillingManagement";
import { UsageTracking } from "./UsageTracking";
import { PricingPlan } from "@/consumer/pages/Subscription";
import { toast } from "sonner";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

export const UserSubscriptionStatus = () => {
  const { user } = useAuth();
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [showUsageModal, setShowUsageModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { isMobile } = useMobileDetection();

  // Fetch subscription data from Supabase
  const { data: subscription, isLoading, refetch } = useQuery({
    queryKey: ["user-subscription", user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      // First check our database
      const { data: dbSubscription } = await supabase
        .from("subscribers")
        .select("*")
        .eq("user_id", user.id)
        .single();

      // If no database record or it's old, refresh from Stripe
      if (!dbSubscription || new Date(dbSubscription.updated_at) < new Date(Date.now() - 5 * 60 * 1000)) {
        const { data: stripeData } = await supabase.functions.invoke('check-subscription');
        
        // Fetch updated data from database
        const { data: updatedSubscription } = await supabase
          .from("subscribers")
          .select("*")
          .eq("user_id", user.id)
          .single();
        
        return updatedSubscription;
      }
      
      return dbSubscription;
    },
    enabled: !!user
  });

  const handleRefreshSubscription = async () => {
    setIsRefreshing(true);
    try {
      await supabase.functions.invoke('check-subscription');
      await refetch();
      toast.success("Subscription status updated");
    } catch (error) {
      toast.error("Failed to refresh subscription status");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Mock current plan data for UsageTracking - this would normally come from the subscription
  const currentPlan: PricingPlan = {
    id: subscription?.subscription_tier?.toLowerCase() || 'starter',
    name: subscription?.subscription_tier || 'Starter',
    price: subscription?.subscription_tier === 'Professional' ? 1599 : 
           subscription?.subscription_tier === 'Premium' ? 3199 : 799,
    period: '/month',
    description: 'Your current subscription plan',
    features: [],
    limits: {
      medicine: subscription?.subscription_tier === 'Premium' ? -1 : 
               subscription?.subscription_tier === 'Professional' ? 15 : 5,
      cosmetic: subscription?.subscription_tier === 'Premium' ? -1 : 
               subscription?.subscription_tier === 'Professional' ? 15 : 5,
      hair: subscription?.subscription_tier === 'Premium' ? 10 : 
            subscription?.subscription_tier === 'Professional' ? 3 : 1,
      skin: subscription?.subscription_tier === 'Premium' ? 10 : 
            subscription?.subscription_tier === 'Professional' ? 3 : 1
    },
    color: 'cosmetic',
    buttonText: 'Current Plan'
  };

  if (!user) return null;

  if (isLoading) {
    return (
      <Card className="mb-6 md:mb-8">
        <CardContent className={cn("animate-pulse space-y-3 md:space-y-4", isMobile ? "p-4" : "p-6")}>
          <div className="h-4 bg-gray-200 rounded w-1/3"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        </CardContent>
      </Card>
    );
  }

  if (!subscription || !subscription.subscribed) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 md:mb-8"
      >
        <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50">
          <CardContent className={cn(isMobile ? "p-4" : "p-6")}>
            <div className={cn("flex items-start gap-3 md:gap-4", isMobile ? "flex-col" : "flex-row items-center")}>
              <div className="flex items-center gap-3 flex-1">
                <div className={cn("rounded-full bg-amber-100 flex-shrink-0", isMobile ? "p-2" : "p-3")}>
                  <AlertCircle className={cn("text-amber-600", isMobile ? "h-5 w-5" : "h-6 w-6")} />
                </div>
                <div>
                  <h3 className={cn("font-semibold text-amber-900", isMobile ? "text-sm" : "")}>No Active Subscription</h3>
                  <p className={cn("text-amber-700", isMobile ? "text-xs" : "text-sm")}>
                    Choose a plan below to unlock premium features and unlimited analyses.
                  </p>
                </div>
              </div>
              <div className={cn("flex gap-2", isMobile ? "w-full justify-between items-center" : "")}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefreshSubscription}
                  disabled={isRefreshing}
                  className="border-amber-300 text-amber-700 hover:bg-amber-50"
                >
                  {isRefreshing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                </Button>
                <Badge variant="outline" className={cn("bg-amber-100 text-amber-800 border-amber-300", isMobile ? "text-xs" : "")}>
                  Free Trial Available
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  const subscriptionEndDate = subscription.subscription_end ? new Date(subscription.subscription_end) : null;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 md:mb-8"
      >
        <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50">
          <CardHeader className={cn("pb-3 md:pb-4", isMobile ? "px-4 pt-4" : "")}>
            <div className={cn("flex items-start justify-between", isMobile ? "flex-col gap-3" : "flex-row items-center")}>
              <div className="flex items-center gap-2 md:gap-3">
                <div className={cn("rounded-full bg-emerald-100", isMobile ? "p-2" : "p-3")}>
                  <Crown className={cn("text-emerald-600", isMobile ? "h-5 w-5" : "h-6 w-6")} />
                </div>
                <div>
                  <CardTitle className={cn("text-emerald-900", isMobile ? "text-base" : "")}>Current Subscription</CardTitle>
                  <p className={cn("text-emerald-700", isMobile ? "text-xs" : "text-sm")}>Your active plan and benefits</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRefreshSubscription}
                  disabled={isRefreshing}
                  className="text-emerald-700 hover:bg-emerald-100"
                >
                  {isRefreshing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                </Button>
                <Badge className={cn("bg-emerald-100 text-emerald-800 border-emerald-300", isMobile ? "text-xs" : "")}>
                  <Check className="w-3 h-3 mr-1" />
                  Active
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className={cn("space-y-3 md:space-y-4", isMobile ? "px-4 pb-4" : "")}>
            <div className={cn("gap-3 md:gap-4", isMobile ? "space-y-3" : "grid grid-cols-1 md:grid-cols-3")}>
              <div className="space-y-0.5 md:space-y-1">
                <p className={cn("text-emerald-600 font-medium", isMobile ? "text-xs" : "text-sm")}>Plan</p>
                <p className={cn("font-semibold text-emerald-900", isMobile ? "text-base" : "text-lg")}>{subscription.subscription_tier}</p>
              </div>
              <div className="space-y-0.5 md:space-y-1">
                <p className={cn("text-emerald-600 font-medium", isMobile ? "text-xs" : "text-sm")}>Monthly Cost</p>
                <p className={cn("font-semibold text-emerald-900", isMobile ? "text-base" : "text-lg")}>
                  ₹{currentPlan.price}/month
                </p>
              </div>
              <div className="space-y-0.5 md:space-y-1">
                <p className={cn("text-emerald-600 font-medium", isMobile ? "text-xs" : "text-sm")}>Next Billing</p>
                <p className={cn("font-semibold text-emerald-900 flex items-center gap-1", isMobile ? "text-base" : "text-lg")}>
                  <Calendar className="w-4 h-4" />
                  {subscriptionEndDate?.toLocaleDateString() || 'N/A'}
                </p>
              </div>
            </div>
            
            <div className={cn("flex gap-2 md:gap-3 pt-2 md:pt-4", isMobile ? "flex-col" : "flex-row")}>
              <Button 
                variant="outline" 
                className={cn("border-emerald-300 text-emerald-700 hover:bg-emerald-50", isMobile ? "w-full" : "")}
                onClick={() => setShowBillingModal(true)}
                size={isMobile ? "default" : "default"}
              >
                <CreditCard className="w-4 h-4 mr-2" />
                Manage Billing
              </Button>
              <Button 
                variant="outline" 
                className={cn("border-emerald-300 text-emerald-700 hover:bg-emerald-50", isMobile ? "w-full" : "")}
                onClick={() => setShowUsageModal(true)}
                size={isMobile ? "default" : "default"}
              >
                <Activity className="w-4 h-4 mr-2" />
                View Usage
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Modals */}
      <BillingManagement 
        open={showBillingModal}
        onOpenChange={setShowBillingModal}
        subscription={subscription ? {
          plan: subscription.subscription_tier || 'Unknown',
          status: subscription.subscribed ? 'active' : 'inactive',
          currentPeriodEnd: subscriptionEndDate || new Date(),
          price: currentPlan.price,
          currency: 'INR'
        } : undefined}
      />
      
      <UsageTracking 
        open={showUsageModal}
        onOpenChange={setShowUsageModal}
        currentPlan={currentPlan}
      />
    </>
  );
};
