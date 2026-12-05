import { useLazyList } from "@/hooks/useLazyList";
import { LazyListFooter } from "@/components/ui/lazy-list-footer";
import { useState, useEffect, useCallback, ReactNode } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { PasswordChangeForm } from "@/components/profile/PasswordChangeForm";
import { EmailPreferencesSection } from "@/components/profile/EmailPreferencesSection";
import { DeleteAccountSection } from "@/components/profile/DeleteAccountSection";
import { ResearchConsentToggle } from "@/components/privacy/ResearchConsentToggle";
import {
  Shield,
  KeyRound,
  Smartphone,
  Mail,
  Phone,
  Monitor,
  Tablet,
  LogOut,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Bell,
  Megaphone,
  Download,
  ChevronDown,
} from "lucide-react";

type LoginEventRow = {
  id: string;
  event_type: string;
  device_label: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  session_id: string | null;
  last_seen_at: string;
  created_at: string;
};

type SessionItem = {
  id: string;
  sessionId: string | null;
  icon: typeof Smartphone;
  name: string;
  detail: string;
  current: boolean;
  lastActiveLabel: string;
  lastSeenAt: Date;
};

type ActivityItem = {
  id: string;
  success: boolean;
  label: string;
  meta: string;
};

function relativeTime(date: Date): string {
  const diff = Date.now() - date.getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return date.toLocaleDateString();
}

function deviceIcon(type: string | null | undefined) {
  if (type === "mobile") return Smartphone;
  if (type === "tablet") return Tablet;
  return Monitor;
}

function getCurrentSessionId(accessToken: string | null | undefined): string | null {
  if (!accessToken) return null;
  try {
    const payload = JSON.parse(atob(accessToken.split(".")[1]));
    return payload.session_id || payload.sid || null;
  } catch {
    return null;
  }
}

type StatusTone = "good" | "bad" | "neutral";

const tonePill: Record<StatusTone, string> = {
  good: "bg-scoring-excellent/10 text-scoring-excellent",
  bad: "bg-scoring-poor/10 text-scoring-poor",
  neutral: "bg-muted text-muted-foreground",
};

function StatusPill({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest ${tonePill[tone]}`}
    >
      {children}
    </span>
  );
}

function SectionHeader({
  label,
  hint,
  tone = "default",
}: {
  label: string;
  hint?: string;
  tone?: "default" | "danger";
}) {
  return (
    <div className="flex items-baseline justify-between mb-3 px-1">
      <h3
        className={`text-[10px] font-bold uppercase tracking-[0.2em] ${
          tone === "danger" ? "text-destructive" : "text-muted-foreground"
        }`}
      >
        {label}
      </h3>
      {hint && <span className="text-[10px] text-muted-foreground/70">{hint}</span>}
    </div>
  );
}

interface SettingRowProps {
  icon: React.ElementType;
  title: string;
  subtitle?: ReactNode;
  pill?: { tone: StatusTone; text: string };
  action?: ReactNode;
  onClick?: () => void;
}

function SettingRow({ icon: Icon, title, subtitle, pill, action }: SettingRowProps) {
  return (
    <div className="flex items-center gap-4 px-5 py-4 hover:bg-muted/30 transition-colors">
      <div className="h-9 w-9 rounded-lg bg-muted/60 flex items-center justify-center shrink-0">
        <Icon className="h-4 w-4 text-foreground/70" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-medium text-foreground">{title}</p>
          {pill && <StatusPill tone={pill.tone}>{pill.text}</StatusPill>}
        </div>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

interface SecurityTabProps {
  user: { email?: string | null; phone?: string | null } | null;
  /** Phone layout: hide helper text, "coming soon" rows and trim login history. */
  compact?: boolean;
}

export function SecurityTab({ user, compact = false }: SecurityTabProps) {
  const { toast } = useToast();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [sessions, setSessions] = useState<SessionItem[]>([]);

  const sessLazy = useLazyList(sessions, 8);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  const loadSecurityData = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    const currentSessionId = getCurrentSessionId(session?.access_token);
    if (!userId) {
      setLoadingSessions(false);
      setLoadingActivity(false);
      return;
    }

    // Active sessions: rows of type 'session_active' active within last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: sessionRows } = await supabase
      .from("user_login_events")
      .select("*")
      .eq("user_id", userId)
      .eq("event_type", "session_active")
      .gte("last_seen_at", thirtyDaysAgo)
      .order("last_seen_at", { ascending: false })
      .limit(20);

    const items: SessionItem[] = (sessionRows ?? []).map((r: LoginEventRow) => {
      const lastSeen = new Date(r.last_seen_at);
      const isCurrent = !!currentSessionId && r.session_id === currentSessionId;
      return {
        id: r.id,
        sessionId: r.session_id,
        icon: deviceIcon(r.device_type),
        name: r.device_label || "Unknown device",
        detail: [r.os, r.browser].filter(Boolean).join(" · ") || "Unknown",
        current: isCurrent,
        lastActiveLabel: isCurrent ? "Active now" : relativeTime(lastSeen),
        lastSeenAt: lastSeen,
      };
    });
    // Ensure current session sorts first
    items.sort((a, b) => (a.current === b.current ? 0 : a.current ? -1 : 1));
    setSessions(items);
    setLoadingSessions(false);

    // Recent activity: last 10 sign_in / sign_in_failed / sign_out events
    const { data: activityRows } = await supabase
      .from("user_login_events")
      .select("*")
      .eq("user_id", userId)
      .in("event_type", ["sign_in", "sign_in_failed", "sign_out"])
      .order("created_at", { ascending: false })
      .limit(10);

    const acts: ActivityItem[] = (activityRows ?? []).map((r: LoginEventRow) => {
      const success = r.event_type !== "sign_in_failed";
      const label =
        r.event_type === "sign_in"
          ? "Successful sign-in"
          : r.event_type === "sign_out"
          ? "Signed out"
          : "Failed sign-in attempt";
      const device = r.device_label || "Unknown device";
      const when = relativeTime(new Date(r.created_at));
      return { id: r.id, success, label, meta: `${device} · ${when}` };
    });
    setActivity(acts);
    setLoadingActivity(false);
  }, []);

  useEffect(() => {
    loadSecurityData();
  }, [loadSecurityData]);

  const comingSoon = (feature: string) =>
    toast({
      title: `${feature} — coming soon`,
      description: "We're building this. Stay tuned!",
    });

  const handleSignOutOthers = async () => {
    setSigningOutOthers(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) throw error;
      toast({
        title: "Signed out other devices",
        description: "Other sessions will be revoked on their next refresh.",
      });
      await loadSecurityData();
    } catch (e: any) {
      toast({
        title: "Couldn't sign out other devices",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSigningOutOthers(false);
    }
  };

  const sections = [
    { key: "auth", delay: 0 },
    { key: "devices", delay: 0.05 },
    { key: "activity", delay: 0.1 },
    { key: "notifications", delay: 0.15 },
    { key: "danger", delay: 0.2 },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* AUTHENTICATION */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: sections[0].delay }}
      >
        <SectionHeader label="Authentication" />
        <Card className="overflow-hidden border-border">
          <div className="divide-y divide-border">
            <div>
              <SettingRow
                icon={KeyRound}
                title="Password"
                subtitle={compact ? undefined : "Last changed 12 days ago"}
                pill={{ tone: "good", text: "Strong" }}
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPasswordOpen((v) => !v)}
                  >
                    {passwordOpen ? "Cancel" : "Change"}
                    <ChevronDown
                      className={`h-3.5 w-3.5 ml-1 transition-transform ${
                        passwordOpen ? "rotate-180" : ""
                      }`}
                    />
                  </Button>
                }
              />
              {passwordOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="px-5 pb-5 pt-1 bg-muted/20"
                >
                  <PasswordChangeForm />
                </motion.div>
              )}
            </div>

            {!compact && <SettingRow
              icon={Smartphone}
              title="Two-factor authentication"
              subtitle="Add an extra layer of security at sign-in"
              pill={{ tone: "bad", text: "Disabled" }}
              action={
                <Button size="sm" onClick={() => comingSoon("Two-factor authentication")}>
                  Set up
                </Button>
              }
            />}

            <SettingRow
              icon={Mail}
              title="Recovery email"
              subtitle={user?.email || "Not set"}
              pill={user?.email ? { tone: "good", text: "Verified" } : { tone: "bad", text: "Missing" }}
              action={
                <Button variant="outline" size="sm" onClick={() => comingSoon("Recovery email")}>
                  Edit
                </Button>
              }
            />

            <SettingRow
              icon={Phone}
              title="Recovery phone"
              subtitle={user?.phone ? `+•• ${user.phone.slice(-4).padStart(user.phone.length, "•")}` : "Not set"}
              pill={user?.phone ? { tone: "good", text: "Verified" } : { tone: "neutral", text: "Optional" }}
              action={
                <Button variant="outline" size="sm" onClick={() => comingSoon("Recovery phone")}>
                  Edit
                </Button>
              }
            />
          </div>
        </Card>
      </motion.section>

      {/* DEVICES & SESSIONS */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: sections[1].delay }}
      >
        <SectionHeader
          label="Devices & Sessions"
          hint={compact ? undefined : loadingSessions ? "Loading…" : `${sessions.length} active`}
        />
        <Card className="overflow-hidden border-border">
          <div className="divide-y divide-border">
            {loadingSessions ? (
              <div className="px-5 py-6 text-sm text-muted-foreground">Loading sessions…</div>
            ) : sessions.length === 0 ? (
              <div className="px-5 py-6 text-sm text-muted-foreground">
                No active sessions yet. Your devices will appear here once you sign in.
              </div>
            ) : (
              sessLazy.visible.map((s) => (
                <SettingRow
                  key={s.id}
                  icon={s.icon}
                  title={s.name}
                  subtitle={`${s.detail} · ${s.lastActiveLabel}`}
                  pill={
                    s.current
                      ? { tone: "good", text: "This device" }
                      : { tone: "neutral", text: s.lastActiveLabel }
                  }
                  action={
                    s.current ? null : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-scoring-poor hover:text-scoring-poor"
                        onClick={() =>
                          toast({
                            title: "Per-device sign-out",
                            description:
                              "Use 'Sign out of all other devices' below — that revokes every other session.",
                          })
                        }
                      >
                        <LogOut className="h-3.5 w-3.5 mr-1" />
                        Sign out
                      </Button>
                    )
                  }
                />
              ))
            )}
            <div className="px-5 py-3 bg-muted/20 flex items-center justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOutOthers}
                disabled={signingOutOthers || sessions.filter((s) => !s.current).length === 0}
              >
                {signingOutOthers ? "Signing out…" : "Sign out of all other devices"}
              </Button>
            </div>
          </div>
        {!loadingSessions && <LazyListFooter hasMore={sessLazy.hasMore} shown={sessLazy.visible.length} total={sessLazy.total} onMore={sessLazy.loadMore} sentinelRef={sessLazy.sentinelRef} />}
        </Card>
      </motion.section>

      {/* LOGIN ACTIVITY */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: sections[2].delay }}
      >
        <SectionHeader
          label="Recent Login Activity"
          hint={compact ? undefined : loadingActivity ? "Loading…" : `Last ${activity.length} events`}
        />
        <Card className="overflow-hidden border-border">
          <div className="divide-y divide-border">
            {loadingActivity ? (
              <div className="px-5 py-6 text-sm text-muted-foreground">Loading activity…</div>
            ) : activity.length === 0 ? (
              <div className="px-5 py-6 text-sm text-muted-foreground">
                No login history yet. New sign-in events will appear here.
              </div>
            ) : (
              (compact ? activity.slice(0, 5) : activity).map((a) => (
                <SettingRow
                  key={a.id}
                  icon={a.success ? CheckCircle2 : AlertTriangle}
                  title={a.label}
                  subtitle={a.meta}
                  pill={
                    a.success
                      ? { tone: "good", text: "OK" }
                      : { tone: "bad", text: "Review" }
                  }
                />
              ))
            )}
          </div>
        </Card>
      </motion.section>

      {/* NOTIFICATIONS */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: sections[3].delay }}
      >
        <SectionHeader label="Notifications & Privacy" />
        <Card className="overflow-hidden border-border">
          <div className="divide-y divide-border">
            <div className="p-5">
              <EmailPreferencesSection />
            </div>
            <SettingRow
              icon={Bell}
              title="Login alerts"
              subtitle={compact ? undefined : "Email me when a new device signs in"}
              action={
                <Switch
                  checked={loginAlerts}
                  onCheckedChange={(v) => {
                    setLoginAlerts(v);
                    toast({ title: v ? "Login alerts on" : "Login alerts off" });
                  }}
                />
              }
            />
            <SettingRow
              icon={Megaphone}
              title="Marketing emails"
              subtitle={compact ? undefined : "Tips, offers, and product updates"}
              action={
                <Switch
                  checked={marketingOptIn}
                  onCheckedChange={(v) => {
                    setMarketingOptIn(v);
                    toast({ title: v ? "Subscribed" : "Unsubscribed" });
                  }}
                />
              }
            />
          </div>
        </Card>
      </motion.section>

      {/* DANGER ZONE */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: sections[4].delay }}
      >
        <SectionHeader label="Danger Zone" tone="danger" />
        <Card className="overflow-hidden border-destructive/30">
          <div className="divide-y divide-destructive/20">
            {!compact && <SettingRow
              icon={Download}
              title="Export my data"
              subtitle="Download a copy of your profile, scans, and reports"
              action={
                <Button variant="outline" size="sm" onClick={() => comingSoon("Data export")}>
                  Request export
                </Button>
              }
            />}
            <div className="p-5 space-y-4">
              <ResearchConsentToggle variant="consumer" />
              <DeleteAccountSection />
            </div>
          </div>
        </Card>
      </motion.section>
    </motion.div>
  );
}

export default SecurityTab;
