import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { PaymentHandler } from "@/components/subscription/PaymentHandler";
import {
  CreditCard,
  Wallet,
  Receipt,
  Calendar,
  Sparkles,
  ArrowRight,
  Plus,
  Download,
  AlertCircle,
  Check,
  Crown,
  Building2,
  Pill,
  Palette,
  Scissors,
  Droplet,
} from "lucide-react";

interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  period: string;
  description: string;
  features: string[];
  limits: { medicine: number; cosmetic: number; hair: number; skin: number };
  color: string;
  popular?: boolean;
  buttonText: string;
}

interface PlansBillingTabProps {
  subscriptionPlans: SubscriptionPlan[];
  /** ID of the user's currently active plan, if known. */
  currentPlanId?: string;
}

type CategoryKey = "skin" | "hair" | "medicine" | "cosmetic";

interface JourneyRow {
  id: string;
  title: string;
  subtitle: string;
  clinicName: string;
  category: CategoryKey;
  total: number;
  used: number;
  nextLabel: string;
  nextValue: string;
}

interface InvoiceRow {
  id: string;
  description: string;
  meta: string;
  category: CategoryKey;
  amount: number;
  balance: number;
  status: "paid" | "due" | "refunded";
  invoiceDate: string;
}

interface WalletRow {
  id: string;
  clinic_id: string;
  clinic_name: string;
  balance: number;
}

const categoryClasses: Record<
  CategoryKey,
  { dot: string; text: string; ring: string; soft: string; border: string }
> = {
  skin: {
    dot: "bg-category-skin",
    text: "text-category-skin",
    ring: "ring-category-skin/30",
    soft: "bg-category-skin-light",
    border: "border-category-skin/40",
  },
  hair: {
    dot: "bg-category-hair",
    text: "text-category-hair",
    ring: "ring-category-hair/30",
    soft: "bg-category-hair-light",
    border: "border-category-hair/40",
  },
  medicine: {
    dot: "bg-category-medicine",
    text: "text-category-medicine",
    ring: "ring-category-medicine/30",
    soft: "bg-category-medicine-light",
    border: "border-category-medicine/40",
  },
  cosmetic: {
    dot: "bg-category-cosmetic",
    text: "text-category-cosmetic",
    ring: "ring-category-cosmetic/30",
    soft: "bg-category-cosmetic-light",
    border: "border-category-cosmetic/40",
  },
};

const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

const formatDate = (iso?: string | null) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
};

const normalizeCategory = (raw?: string | null): CategoryKey => {
  const v = (raw || "").toLowerCase();
  if (v.includes("hair")) return "hair";
  if (v.includes("skin") || v.includes("derma")) return "skin";
  if (v.includes("cosmetic") || v.includes("aesthetic") || v.includes("laser")) return "cosmetic";
  return "medicine";
};

export function PlansBillingTab({ subscriptionPlans, currentPlanId }: PlansBillingTabProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [journeys, setJourneys] = useState<JourneyRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [walletRes, packagesRes, plansRes, invoicesRes] = await Promise.all([
          supabase
            .from("patient_wallets")
            .select("id, balance, clinic_id, clinics(clinic_name)")
            .eq("patient_id", user.id),
          supabase
            .from("patient_packages")
            .select(
              "id, total_sessions, sessions_used, sessions_remaining, valid_until, status, clinic_id, clinics(clinic_name), treatment_packages(package_name, package_category)"
            )
            .eq("patient_id", user.id)
            .in("status", ["active", "Active"]),
          supabase
            .from("patient_treatment_plans")
            .select(
              "id, plan_name, plan_type, total_sessions, completed_sessions, end_date, plan_status, clinic_id, clinics(clinic_name)"
            )
            .eq("patient_id", user.id)
            .in("plan_status", ["active", "Active", "in_progress"]),
          supabase
            .from("invoices")
            .select(
              "id, invoice_number, invoice_date, total_amount, paid_amount, balance_amount, payment_status, status, clinic_id, clinics(clinic_name)"
            )
            .eq("patient_id", user.id)
            .order("invoice_date", { ascending: false })
            .limit(10),
        ]);

        if (cancelled) return;

        // Wallets
        const walletRows: WalletRow[] = (walletRes.data || []).map((w: any) => ({
          id: w.id,
          clinic_id: w.clinic_id,
          clinic_name: w.clinics?.clinic_name || "Clinic",
          balance: Number(w.balance) || 0,
        }));
        setWallets(walletRows);

        // Journeys: union of packages + treatment plans
        const pkgRows: JourneyRow[] = (packagesRes.data || []).map((p: any) => ({
          id: `pkg-${p.id}`,
          title: p.treatment_packages?.package_name || "Treatment Package",
          subtitle: `Valid until ${formatDate(p.valid_until)}`,
          clinicName: p.clinics?.clinic_name || "Clinic",
          category: normalizeCategory(p.treatment_packages?.package_category),
          total: p.total_sessions || 0,
          used: p.sessions_used || 0,
          nextLabel: "Expires",
          nextValue: formatDate(p.valid_until),
        }));
        const planRows: JourneyRow[] = (plansRes.data || []).map((p: any) => ({
          id: `plan-${p.id}`,
          title: p.plan_name || "Treatment Plan",
          subtitle: p.plan_type ? `${p.plan_type}` : "Care plan",
          clinicName: p.clinics?.clinic_name || "Clinic",
          category: normalizeCategory(p.plan_type),
          total: p.total_sessions || 0,
          used: p.completed_sessions || 0,
          nextLabel: "Ends",
          nextValue: formatDate(p.end_date),
        }));
        setJourneys([...pkgRows, ...planRows]);

        // Invoices
        const invRows: InvoiceRow[] = (invoicesRes.data || []).map((i: any) => {
          const balance = Number(i.balance_amount) || 0;
          const paid = Number(i.paid_amount) || 0;
          const status: InvoiceRow["status"] =
            i.payment_status === "refunded"
              ? "refunded"
              : balance > 0
              ? "due"
              : paid > 0
              ? "paid"
              : "due";
          return {
            id: i.id,
            description: i.invoice_number ? `Invoice ${i.invoice_number}` : "Invoice",
            meta: `${formatDate(i.invoice_date)} · ${i.clinics?.clinic_name || "Clinic"}`,
            category: "medicine",
            amount: Number(i.total_amount) || 0,
            balance,
            status,
            invoiceDate: i.invoice_date,
          };
        });
        setInvoices(invRows);
      } catch (e) {
        console.error("PlansBillingTab fetch error:", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const walletBalance = useMemo(
    () => wallets.reduce((sum, w) => sum + w.balance, 0),
    [wallets]
  );
  const unpaidAmount = useMemo(
    () => invoices.reduce((sum, i) => sum + (i.balance > 0 ? i.balance : 0), 0),
    [invoices]
  );
  const nextDue = useMemo(
    () => invoices.find((i) => i.balance > 0),
    [invoices]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT — Journeys + Transactions */}
        <div className="lg:col-span-8 space-y-8">
          {/* Active Treatment Journeys */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Active Treatment Journeys
                </h3>
                <p className="text-xs text-muted-foreground/80 mt-0.5">
                  Track sessions, milestones, and upcoming visits
                </p>
              </div>
              <Badge variant="secondary" className="font-mono text-xs">
                {loading ? "…" : `${journeys.length} Active`}
              </Badge>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-xl" />
                ))}
              </div>
            ) : journeys.length === 0 ? (
              <Card className="p-8 border-dashed border-border text-center">
                <div className="mx-auto h-10 w-10 rounded-full bg-muted flex items-center justify-center mb-3">
                  <Sparkles className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium">No active treatments</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Your purchased packages and care plans will appear here.
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {journeys.map((j, idx) => {
                  const c = categoryClasses[j.category];
                  const total = Math.max(j.total, 1);
                  return (
                    <motion.div
                      key={j.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.06 }}
                    >
                      <Card className="p-5 border-border hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex gap-3 min-w-0">
                            <div className={`mt-1.5 h-3 w-3 rounded-sm shrink-0 ${c.dot}`} />
                            <div className="min-w-0">
                              <h4 className="font-semibold text-foreground truncate">
                                {j.title}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                <span className={`font-medium ${c.text} capitalize`}>
                                  {j.category}
                                </span>{" "}
                                · {j.subtitle}
                                {j.total > 0 ? ` · ${j.total} sessions` : ""}
                              </p>
                              <div className="flex items-center gap-1.5 mt-2">
                                <Building2 className="h-3 w-3 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground font-medium">
                                  {j.clinicName}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-sm font-semibold">
                              {String(j.used).padStart(2, "0")} /{" "}
                              {String(j.total).padStart(2, "0")}
                            </div>
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {j.nextLabel}: {j.nextValue}
                            </div>
                          </div>
                        </div>

                        {j.total > 0 && (
                          <div className="relative mt-6">
                            <div className="absolute top-1/2 h-px w-full -translate-y-1/2 bg-border" />
                            <div className="relative flex justify-between">
                              {Array.from({ length: total }).map((_, i) => {
                                const done = i < j.used;
                                const current = i === j.used;
                                return (
                                  <div
                                    key={i}
                                    className={`h-2.5 w-2.5 rounded-full ring-4 ring-background transition-all ${
                                      done
                                        ? `${c.dot}`
                                        : current
                                        ? `${c.dot} animate-pulse`
                                        : "bg-muted"
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Transaction History */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Transaction History
                </h3>
                <p className="text-xs text-muted-foreground/80 mt-0.5">
                  All invoices and payments
                </p>
              </div>
              <Button variant="ghost" size="sm" className="gap-1.5">
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
            </div>

            <Card className="overflow-hidden border-border">
              <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-3 bg-muted/40 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <div className="col-span-7">Description</div>
                <div className="col-span-3 text-right">Amount</div>
                <div className="col-span-2 text-right">Status</div>
              </div>
              {loading ? (
                <div className="p-5 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : invoices.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                  No transactions yet.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {invoices.map((tx) => (
                    <div
                      key={tx.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 px-5 py-4 text-sm hover:bg-muted/30 transition-colors"
                    >
                      <div className="md:col-span-7">
                        <div className="font-medium text-foreground">{tx.description}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{tx.meta}</div>
                      </div>
                      <div className="md:col-span-3 md:text-right font-mono tabular-nums font-semibold">
                        {formatINR(tx.amount)}
                      </div>
                      <div className="md:col-span-2 md:text-right">
                        {tx.status === "paid" && (
                          <span className="text-[10px] font-bold uppercase tracking-widest text-scoring-excellent">
                            Paid
                          </span>
                        )}
                        {tx.status === "due" && (
                          <span className="text-[10px] font-bold uppercase tracking-widest text-scoring-poor">
                            Due {formatINR(tx.balance)}
                          </span>
                        )}
                        {tx.status === "refunded" && (
                          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            Refunded
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </section>
        </div>

        {/* RIGHT — Wallet + Upcoming */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Wallet */}
          <Card className="p-6 bg-foreground text-background border-foreground overflow-hidden relative">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 opacity-70" />
                <p className="text-xs font-bold uppercase tracking-widest opacity-60">
                  Total Wallet Balance
                </p>
              </div>
              <Sparkles className="h-4 w-4 opacity-40" />
            </div>
            <div className="mt-4">
              {loading ? (
                <Skeleton className="h-10 w-32 bg-background/20" />
              ) : (
                <div className="font-mono text-4xl font-light tracking-tight tabular-nums">
                  {formatINR(walletBalance)}
                </div>
              )}
              <p className="mt-1 text-xs opacity-50">
                {wallets.length > 0
                  ? `Across ${wallets.length} clinic${wallets.length > 1 ? "s" : ""}`
                  : "No clinic wallet yet"}
              </p>
            </div>

            {/* Per-clinic breakdown */}
            {!loading && wallets.length > 0 && (
              <div className="mt-5 space-y-2 border-t border-background/10 pt-4">
                {wallets.slice(0, 3).map((w) => (
                  <div key={w.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Building2 className="h-3 w-3 opacity-50 shrink-0" />
                      <span className="opacity-80 truncate">{w.clinic_name}</span>
                    </div>
                    <span className="font-mono font-semibold tabular-nums opacity-90">
                      {formatINR(w.balance)}
                    </span>
                  </div>
                ))}
                {wallets.length > 3 && (
                  <div className="text-[10px] opacity-50 text-right">
                    +{wallets.length - 3} more
                  </div>
                )}
              </div>
            )}

            <Button
              className="mt-6 w-full bg-background text-foreground hover:bg-background/90"
              onClick={() => navigate("/wallet")}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Manage Wallet
            </Button>
            <div className="pointer-events-none absolute -right-16 -bottom-16 h-48 w-48 rounded-full bg-gradient-to-br from-category-skin/20 via-category-medicine/20 to-category-cosmetic/20 blur-3xl" />
          </Card>

          {/* Upcoming commitments */}
          <Card className="p-6 border-border">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Upcoming Commitments
            </h3>

            <div className="mt-5 space-y-5">
              {nextDue ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Calendar className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Next Payment Due</p>
                      <p className="text-xs text-muted-foreground italic">
                        {formatDate(nextDue.invoiceDate)}
                      </p>
                    </div>
                  </div>
                  <p className="font-mono text-sm tabular-nums font-semibold">
                    {formatINR(nextDue.balance)}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No upcoming dues. You're all set.</p>
              )}

              {unpaidAmount > 0 && (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <AlertCircle className="h-4 w-4 mt-0.5 text-scoring-poor shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Outstanding Balance</p>
                        <p className="text-xs text-muted-foreground">
                          Across {invoices.filter((i) => i.balance > 0).length} invoice(s)
                        </p>
                      </div>
                    </div>
                    <p className="font-mono text-sm tabular-nums font-semibold text-scoring-poor">
                      {formatINR(unpaidAmount)}
                    </p>
                  </div>

                  <Button variant="outline" className="w-full">
                    Settle {formatINR(unpaidAmount)} Balance
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                </>
              )}
            </div>
          </Card>
        </aside>
      </div>


      {/* Footer audit line */}
      <div className="flex items-center justify-between border-t border-border pt-4 text-[10px] font-medium uppercase tracking-[0.25em] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Receipt className="h-3 w-3" />
          Cryptographic receipts available
        </span>
        <span>Medikno Billing Ledger</span>
      </div>
    </motion.div>
  );
}

function LimitTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Pill;
  label: string;
  value: number;
}) {
  const display = value === -1 ? "∞" : value;
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="font-mono text-sm font-semibold tabular-nums">{display}</span>
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

export default PlansBillingTab;
