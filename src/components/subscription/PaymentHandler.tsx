
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface PaymentHandlerProps {
  planId: string;
  children: (handlePayment: () => void, isProcessing: boolean) => React.ReactNode;
  disabled?: boolean;
}

export const PaymentHandler = ({ planId, children, disabled }: PaymentHandlerProps) => {
  const { user } = useAuth();
  const { isMobile } = useMobileDetection();
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);

  const checkProfileCompleteness = async () => {
    if (!user) return false;

    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('full_name, address_line1, city, state, postal_code, country')
        .eq('id', user.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching profile:', error);
        return false;
      }

      if (!profile) {
        console.log('No profile found');
        return false;
      }

      // Check if required address fields are present and not empty
      const isAddressComplete = profile.full_name?.trim() && 
                               profile.address_line1?.trim() && 
                               profile.city?.trim() && 
                               profile.state?.trim() && 
                               profile.postal_code?.trim() && 
                               profile.country?.trim();

      console.log('Profile completeness check:', {
        full_name: !!profile.full_name?.trim(),
        address_line1: !!profile.address_line1?.trim(),
        city: !!profile.city?.trim(),
        state: !!profile.state?.trim(),
        postal_code: !!profile.postal_code?.trim(),
        country: !!profile.country?.trim(),
        isComplete: !!isAddressComplete
      });

      return !!isAddressComplete;
    } catch (error) {
      console.error('Error in profile completeness check:', error);
      return false;
    }
  };

  const handlePayment = async () => {
    if (!user) {
      toast.error("Please log in to subscribe");
      return;
    }

    if (disabled) return;

    setIsProcessing(true);
    
    try {
      // Check if profile is complete with address information
      const isProfileComplete = await checkProfileCompleteness();
      
      if (!isProfileComplete) {
        toast.error("Please complete your profile with address information before subscribing");
        navigate('/profile');
        setIsProcessing(false);
        return;
      }

      console.log('Creating checkout session for plan:', planId);
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { planId }
      });
      
      if (error) {
        console.error('Supabase function error:', error);
        throw error;
      }
      
      if (data?.url) {
        console.log('Opening checkout URL:', data.url);
        // Open Stripe checkout in a new tab
        window.open(data.url, '_blank');
        toast.success("Opening checkout...");
      } else {
        console.error('No checkout URL received:', data);
        toast.error("Unable to create checkout session");
      }
      
    } catch (error: any) {
      console.error('Payment error:', error);
      
      // Provide more specific error messages
      if (error.message?.includes('profile')) {
        toast.error("Please complete your profile with address information");
        navigate('/profile');
      } else if (error.message?.includes('address')) {
        toast.error("Please add your complete address in your profile");
        navigate('/profile');
      } else {
        toast.error("Payment failed. Please try again.");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return <div className={isMobile ? 'touch-none select-none' : ''}>{children(handlePayment, isProcessing)}</div>;
};
