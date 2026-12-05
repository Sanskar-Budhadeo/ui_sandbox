import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";

export type PlanCode = "free" | "basic" | "pro" | "unlimited";

/** Lightweight hook to read the user's current subscription plan code. */
export const usePlanCode = () => {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["user-plan-code", user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<PlanCode> => {
      const { data, error } = await supabase
        .from("user_subscriptions")
        .select("plan_code, status")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error || !data) return "free";
      if (data.status === "canceled") return "free";
      return (data.plan_code as PlanCode) || "free";
    },
  });

  return { planCode: data || "free", isLoading };
};
