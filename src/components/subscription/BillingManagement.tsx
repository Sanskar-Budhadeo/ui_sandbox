
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  CreditCard, 
  Download, 
  Calendar, 
  AlertTriangle, 
  Settings,
  ExternalLink,
  Loader2
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";

interface BillingManagementProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription?: {
    plan: string;
    status: string;
    currentPeriodEnd: Date;
    price: number;
    currency: string;
  };
}

export const BillingManagement = ({ open, onOpenChange, subscription }: BillingManagementProps) => {
  const { user } = useAuth();
  const [isLoadingPortal, setIsLoadingPortal] = useState(false);

  const handleManagePayment = async () => {
    if (!user) {
      toast.error("Please log in to manage your payment method");
      return;
    }

    setIsLoadingPortal(true);
    try {
      // Call Supabase edge function to create customer portal session
      const { data, error } = await supabase.functions.invoke('customer-portal');
      
      if (error) {
        console.error('Error creating portal session:', error);
        toast.error("Failed to open payment management portal");
        return;
      }

      if (data?.url) {
        // Open Stripe Customer Portal in new tab
        window.open(data.url, '_blank');
        toast.success("Opening payment management portal...");
      } else {
        toast.error("Unable to create portal session");
      }
    } catch (error) {
      console.error('Portal error:', error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setIsLoadingPortal(false);
    }
  };

  const handleDownloadInvoice = () => {
    toast.info("Invoice download feature coming soon");
    // Implementation for downloading invoices would go here
  };

  const handleCancelSubscription = () => {
    toast.error("Subscription cancellation requires confirmation");
    // Implementation for subscription cancellation with confirmation dialog
  };

  if (!subscription) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Billing Management
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 text-center">
            <p className="text-gray-600">No active subscription found.</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Billing Management
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Current Plan Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{subscription.plan} Plan</CardTitle>
                    <CardDescription>Your current subscription details</CardDescription>
                  </div>
                  <Badge className="bg-green-100 text-green-800">
                    {subscription.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Monthly Cost</p>
                    <p className="text-lg font-semibold">₹{subscription.price}/month</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Next Billing Date</p>
                    <p className="text-lg font-semibold flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {subscription.currentPeriodEnd.toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Billing Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Billing Actions
                </CardTitle>
                <CardDescription>Manage your payment method and billing preferences</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  onClick={handleManagePayment}
                  disabled={isLoadingPortal}
                  className="w-full justify-start"
                  variant="outline"
                >
                  {isLoadingPortal ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4 mr-2" />
                  )}
                  {isLoadingPortal ? "Opening Portal..." : "Update Payment Method"}
                  <ExternalLink className="w-4 h-4 ml-auto" />
                </Button>
                
                <Button 
                  onClick={handleDownloadInvoice} 
                  className="w-full justify-start"
                  variant="outline"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Latest Invoice
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Danger Zone */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                  Danger Zone
                </CardTitle>
                <CardDescription>Irreversible actions for your subscription</CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  onClick={handleCancelSubscription} 
                  variant="outline"
                  className="w-full border-red-300 text-red-600 hover:bg-red-50"
                >
                  Cancel Subscription
                </Button>
                <p className="text-xs text-gray-500 mt-2">
                  Your subscription will remain active until the end of the current billing period.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
