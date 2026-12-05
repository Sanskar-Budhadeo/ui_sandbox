import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../hooks/useAuth";
import { SUBSCRIPTION_STATUS_QUERY_KEY } from "@/consumer/components/dashboard/SubscribeBanner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  Loader2,
  Crown,
  Sparkles,
  Zap,
  Infinity as InfinityIcon,
  ShieldCheck,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { SEOHead } from "@/components/seo/SEOHead";

// Legacy compatibility type — older components still import { PricingPlan } from this file.
export interface PricingPlan {
  id: string;
  name: string;
  price: number;
  period: string;
  description: string;
  features: string[];
  limits: { medicine: number; cosmetic: number; skin?: number; hair?: number };
  popular?: boolean;
  buttonText?: string;
  color?: string;
}

interface Plan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_inr: number;
  billing_interval: string;
  scan_limit: number | null;
  is_free: boolean;
  features: string[];
  sort_order: number;
}

const PLAN_META: Record<string, { icon: any; gradient: string }> = {
  free: { icon: Sparkles, gradient: "from-muted to-muted/40" },
  basic: { icon: Zap, gradient: "from-category-cosmetic/15 to-category-cosmetic/5" },
  pro: { icon: Crown, gradient: "from-foreground to-foreground/85" },
  unlimited: {
    icon: InfinityIcon,
    gradient: "from-category-medicine/15 to-category-cosmetic/10",
  },
};

const Subscription = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<string>("free");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (params.get("success") === "1") {
      toast.success("Payment successful! Activating your plan…");
      queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY });
    } else if (params.get("canceled") === "1") {
      toast.info("Checkout canceled.");
    }
  }, [params]);

  useEffect(() => {
    const load = async () => {
      const [{ data: pData }, { data: sData }] = await Promise.all([
        supabase
          .from("subscription_plans")
          .select("*")
          .eq("is_active", true)
          .order("sort_order"),
        user
          ? supabase
              .from("user_subscriptions")
              .select("plan_code, status")
              .eq("user_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null } as any),
      ]);
      setPlans((pData || []) as any);
      if (sData?.plan_code && sData.status !== "canceled") setCurrentPlan(sData.plan_code);
      setLoading(false);

      if (params.get("success") === "1" && user) {
        await supabase.functions.invoke("check-subscription");
        const { data: refreshed } = await supabase
          .from("user_subscriptions")
          .select("plan_code, status")
          .eq("user_id", user.id)
          .maybeSingle();
        if (refreshed?.plan_code) setCurrentPlan(refreshed.plan_code);
        queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY });
      }
    };
    load();

    // When the user comes back to the tab (e.g. from Stripe Checkout), re-verify.
    const onFocus = async () => {
      if (!user) return;
      try {
        await supabase.functions.invoke("check-subscription");
      } catch { /* best-effort */ }
      const { data: refreshed } = await supabase
        .from("user_subscriptions")
        .select("plan_code, status")
        .eq("user_id", user.id)
        .maybeSingle();
      if (refreshed?.plan_code && refreshed.status !== "canceled") {
        setCurrentPlan(refreshed.plan_code);
      }
      queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY });
    };
    const onVisible = () => { if (document.visibilityState === "visible") onFocus(); };
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, params, queryClient]);

  const handleSubscribe = async (planCode: string) => {
    if (!user) {
      toast.error("Please sign in first");
      navigate("/login");
      return;
    }
    setBusy(planCode);
    try {
      const { payPlanWithRazorpay } = await import("@/lib/razorpayCheckout");
      const paid = await payPlanWithRazorpay(planCode);
      if (paid) {
        await supabase.functions.invoke("check-subscription");
        queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY });
        setCurrentPlan(planCode);
        toast.success("Payment successful — your plan is active");
      }
    } catch (e: any) {
      toast.error(e.message || "Could not start checkout");
    } finally {
      setBusy(null);
    }
  };

  const handleManage = async () => {
    setBusy("manage");
    try {
      const { data, error } = await supabase.functions.invoke("customer-portal");
      if (error) throw error;
      if (data?.url) window.location.href = data.url;
    } catch (e: any) {
      toast.error(e.message || "Could not open billing portal");
    } finally {
      setBusy(null);
    }
  };

  const orderedPlans = useMemo(
    () => [...plans].sort((a, b) => a.sort_order - b.sort_order),
    [plans],
  );

  return (
    <>
      <SEOHead
        title="Subscription Plans — Medikno"
        description="Choose a Medikno plan to unlock more scans."
      />
      <div className="min-h-[100dvh] bg-gradient-to-b from-background via-background to-muted/30">
        {/* Mobile: title + back live in the app header; only the plan badge shows here */}
        {currentPlan !== "free" && (
          <div className="flex justify-end px-4 pt-3 md:hidden">
            <Badge variant="secondary" className="capitalize">
              {currentPlan}
            </Badge>
          </div>
        )}


        <div className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:py-12">
          <motion.header
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-center md:mb-8"
          >
            <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-foreground/70">
              <ShieldCheck className="h-3 w-3 text-scoring-excellent" />
              Cancel anytime • Secure payments
            </div>
            <h2 className="text-2xl font-bold md:text-4xl">Choose your plan</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
              Free includes 1 scan per type (lifetime). Upgrade for monthly pooled scans.
            </p>
            {currentPlan !== "free" && (
              <div className="mt-4 hidden items-center justify-center gap-3 md:flex">
                <Badge variant="secondary">Current plan: {currentPlan}</Badge>
                <Button size="sm" variant="outline" onClick={handleManage} disabled={busy === "manage"}>
                  {busy === "manage" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Manage billing"}
                </Button>
              </div>
            )}
          </motion.header>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {orderedPlans.map((plan, idx) => {
                const meta = PLAN_META[plan.code] || PLAN_META.free;
                const Icon = meta.icon;
                const isCurrent = currentPlan === plan.code;
                const highlight = plan.code === "pro";
                const isDark = highlight;

                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.05 }}
                    className={`relative overflow-hidden rounded-3xl border ${
                      highlight ? "border-foreground shadow-2xl" : "border-border shadow-sm"
                    }`}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${meta.gradient}`} />
                    {highlight && (
                      <>
                        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-scoring-excellent/30 blur-3xl" />
                        <div className="absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-category-cosmetic/30 blur-3xl" />
                      </>
                    )}

                    {highlight && (
                      <div className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-scoring-excellent px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                        <Star className="h-3 w-3 fill-current" />
                        Most popular
                      </div>
                    )}
                    {isCurrent && !highlight && (
                      <div className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-background">
                        <Check className="h-3 w-3" /> Current
                      </div>
                    )}

                    <div
                      className={`relative flex h-full flex-col p-5 ${
                        isDark ? "text-background" : "text-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                            isDark
                              ? "bg-background/15 text-background"
                              : "bg-background text-foreground border border-border"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="text-base font-semibold leading-tight">{plan.name}</h3>
                          <span
                            className={`text-[11px] uppercase tracking-wide ${
                              isDark ? "text-background/60" : "text-muted-foreground"
                            }`}
                          >
                            {plan.code}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5">
                        {plan.is_free ? (
                          <div className="text-3xl font-bold">Free</div>
                        ) : (
                          <div className="flex items-baseline gap-1">
                            <span className="text-4xl font-bold tracking-tight">₹{plan.price_inr}</span>
                            <span className={`text-sm ${isDark ? "text-background/70" : "text-muted-foreground"}`}>
                              /{plan.billing_interval}
                            </span>
                          </div>
                        )}
                        {plan.description && (
                          <p className={`mt-1.5 text-[13px] ${isDark ? "text-background/75" : "text-muted-foreground"}`}>
                            {plan.description}
                          </p>
                        )}
                      </div>

                      <div className={`my-4 h-px ${isDark ? "bg-background/15" : "bg-border"}`} />

                      <ul className="flex-1 space-y-2.5 text-[13px]">
                        {(plan.features || []).map((f, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span
                              className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full ${
                                isDark
                                  ? "bg-background/20 text-background"
                                  : "bg-scoring-excellent/15 text-scoring-excellent"
                              }`}
                            >
                              <Check className="h-2.5 w-2.5" />
                            </span>
                            <span className={isDark ? "text-background/90" : ""}>{f}</span>
                          </li>
                        ))}
                      </ul>

                      <Button
                        className={`mt-5 h-12 w-full rounded-xl text-sm font-semibold ${
                          isDark ? "bg-background text-foreground hover:bg-background/90" : ""
                        }`}
                        variant={isCurrent ? "outline" : plan.is_free ? "outline" : "default"}
                        disabled={isCurrent || plan.is_free || busy === plan.code}
                        onClick={() => handleSubscribe(plan.code)}
                      >
                        {busy === plan.code ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isCurrent ? (
                          "Your current plan"
                        ) : plan.is_free ? (
                          "Included for everyone"
                        ) : (
                          <>Subscribe for ₹{plan.price_inr}</>
                        )}
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {currentPlan !== "free" && (
            <div className="mt-6 flex justify-center md:hidden">
              <Button variant="outline" size="sm" onClick={handleManage} disabled={busy === "manage"}>
                {busy === "manage" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Manage billing"}
              </Button>
            </div>
          )}

          <p className="mt-8 text-center text-[11px] leading-relaxed text-muted-foreground">
            Free login, doctor appointments, prescriptions, and document uploads are always free.
            <br className="hidden md:block" />
            Paid plans only unlock additional scans.
          </p>
        </div>
      </div>
    </>
  );
};

export default Subscription;
