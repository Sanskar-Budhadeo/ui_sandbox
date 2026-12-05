import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, ArrowRight, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";

interface Props {
  variant?: "mobile" | "desktop";
}

export const SUBSCRIPTION_STATUS_QUERY_KEY = ["consumer-subscription-status"] as const;

/**
 * Invalidate from anywhere (e.g. after Stripe checkout) to force
 * the banner to re-check the user's plan immediately.
 */
export const invalidateSubscriptionStatus = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY });
};

type Status = { isFree: boolean; scanLimit: number | null };

export const SubscribeBanner = ({ variant = "desktop" }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<Status>({
    queryKey: [...SUBSCRIPTION_STATUS_QUERY_KEY, user?.id],
    enabled: !!user?.id,
    // Auto-refresh aggressively so banner hides right after checkout completes.
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchOnReconnect: true,
    queryFn: async () => {
      const { data: sub } = await supabase
        .from("user_subscriptions")
        .select("plan_code, status")
        .eq("user_id", user!.id)
        .maybeSingle();

      const planCode = (sub?.plan_code as string | undefined) ?? "free";
      const status = (sub?.status as string | undefined) ?? "active";

      const { data: plan } = await supabase
        .from("subscription_plans")
        .select("is_free, scan_limit")
        .eq("code", planCode)
        .maybeSingle();

      const isFree = !plan || plan.is_free === true || status !== "active";
      return { isFree, scanLimit: (plan?.scan_limit as number | null) ?? null };
    },
  });

  // Refetch on tab visibility change and BFCache restore (covers Stripe return)
  useEffect(() => {
    const refetch = () => qc.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY });
    const onVisible = () => { if (document.visibilityState === "visible") refetch(); };
    window.addEventListener("focus", refetch);
    window.addEventListener("pageshow", refetch);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", refetch);
      window.removeEventListener("pageshow", refetch);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [qc]);

  // Realtime: react instantly when this user's subscription row changes
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`user-sub-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_subscriptions", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY })
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, qc]);

  if (isLoading || !data?.isFree) return null;

  const subtitle = data.scanLimit && data.scanLimit > 0
    ? `You're on Free — ${data.scanLimit} scans/mo. Unlock unlimited AI scans & insights.`
    : "Upgrade to unlock unlimited AI scans, deeper insights & priority support.";

  if (variant === "mobile") {
    return (
      <button
        onClick={() => navigate("/subscription")}
        className="w-full flex items-center gap-3 rounded-xl border border-category-medicine/30 bg-gradient-to-r from-category-medicine/15 via-category-cosmetic/10 to-scoring-excellent/10 px-3 py-3 text-left shadow-sm active:scale-[0.99] transition-transform"
      >
        <span className="w-9 h-9 rounded-lg bg-category-medicine text-white flex items-center justify-center flex-shrink-0">
          <Crown className="w-4 h-4" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            Subscribe now
            <span className="text-[10px] uppercase tracking-wide bg-category-medicine/15 text-category-medicine px-1.5 py-0.5 rounded">Free plan</span>
          </div>
          <div className="text-[11px] text-muted-foreground line-clamp-2">{subtitle}</div>
        </div>
        <ArrowRight className="w-4 h-4 text-category-medicine flex-shrink-0" />
      </button>
    );
  }

  return (
    <button
      onClick={() => navigate("/subscription")}
      className="w-full flex items-center justify-between rounded-xl border border-category-medicine/30 bg-gradient-to-r from-category-medicine/10 via-category-cosmetic/10 to-scoring-excellent/10 hover:from-category-medicine/15 hover:via-category-cosmetic/15 hover:to-scoring-excellent/15 px-4 py-3 transition-colors text-left"
    >
      <span className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-lg bg-category-medicine text-white flex items-center justify-center">
          <Sparkles className="w-4 h-4" />
        </span>
        <span>
          <span className="block text-sm font-semibold text-foreground">
            Subscribe now — unlock unlimited scans
          </span>
          <span className="block text-[11px] text-muted-foreground">{subtitle}</span>
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-sm font-medium text-category-medicine">
        Upgrade <ArrowRight className="w-4 h-4" />
      </span>
    </button>
  );
};
