
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";

export interface UsageStats {
  medicine: number;
  cosmetic: number;
  hair: number;
  skin: number;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  totalScans: number;
}

export const useUsageStats = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["usage-stats", user?.id],
    queryFn: async (): Promise<UsageStats> => {
      if (!user) throw new Error("User not authenticated");

      // Calculate current billing period (last 30 days)
      const now = new Date();
      const billingPeriodStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      // Get scan counts for each category in the current billing period
      const { data: scans, error } = await supabase
        .from("scans")
        .select("product_category")
        .eq("user_id", user.id)
        .gte("created_at", billingPeriodStart.toISOString());

      if (error) throw error;

      // Count scans by category
      const usage = scans?.reduce((acc, scan) => {
        const category = scan.product_category.toLowerCase();
        acc[category] = (acc[category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      const totalScans = scans?.length || 0;

      return {
        medicine: usage.medicine || 0,
        cosmetic: usage.cosmetic || 0,
        hair: usage.hair || 0,
        skin: usage.skin || 0,
        totalScans,
        billingPeriodStart,
        billingPeriodEnd: now,
      };
    },
    enabled: !!user,
  });
};
