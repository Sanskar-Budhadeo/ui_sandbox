import React, { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Monitor,
  Smartphone,
  Tablet,
  Shield,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  RefreshCw,
  Clock,
  Globe,
} from "lucide-react";

interface LoginHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: string;
}

interface LoginEventRow {
  id: string;
  event_type: string;
  device_label: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  session_id: string | null;
  last_seen_at: string;
  created_at: string;
}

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

function getDeviceIcon(type: string | null | undefined) {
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

function parseCurrentClientInfo() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  let browser = "Web Browser";
  let os = "Unknown OS";
  let deviceType: "desktop" | "mobile" | "tablet" = "desktop";

  if (/mobile/i.test(ua)) deviceType = "mobile";
  else if (/tablet|ipad/i.test(ua)) deviceType = "tablet";

  if (/windows/i.test(ua)) os = "Windows";
  else if (/macintosh|mac os x/i.test(ua)) os = "macOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/linux/i.test(ua)) os = "Linux";

  if (/edg/i.test(ua)) browser = "Microsoft Edge";
  else if (/chrome|crios/i.test(ua)) browser = "Google Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Mozilla Firefox";
  else if (/safari/i.test(ua)) browser = "Apple Safari";

  return { browser, os, deviceType, deviceLabel: `${os} (${browser})` };
}

export const LoginHistoryDialog: React.FC<LoginHistoryDialogProps> = ({
  open,
  onOpenChange,
  userId,
}) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [events, setEvents] = useState<LoginEventRow[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const currentClient = parseCurrentClientInfo();
  const CurrentDeviceIcon = getDeviceIcon(currentClient.deviceType);

  const fetchLoginHistory = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      const targetUserId = userId || session?.user?.id;
      const curSid = getCurrentSessionId(session?.access_token);
      setCurrentSessionId(curSid);

      if (!targetUserId) {
        setEvents([]);
        return;
      }

      const { data, error } = await supabase
        .from("user_login_events")
        .select("*")
        .eq("user_id", targetUserId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        console.error("Error fetching login history:", error);
      } else {
        setEvents(((data || []) as any[]).map((e) => ({ ...e, ip_address: e.ip_address ? String(e.ip_address) : '' })) as LoginEventRow[]);
      }
    } catch (err) {
      console.error("Failed to load login history:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (open) {
      fetchLoginHistory();
    }
  }, [open, fetchLoginHistory]);

  const handleSignOutOthers = async () => {
    try {
      setSigningOutOthers(true);
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) throw error;
      toast({
        title: "Signed out other devices",
        description: "All other active sessions have been revoked.",
      });
      await fetchLoginHistory();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Action failed",
        description: err.message || "Failed to sign out other sessions",
      });
    } finally {
      setSigningOutOthers(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-6">
        <DialogHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Shield className="h-5 w-5" />
              </div>
              <DialogTitle className="text-xl font-semibold">Login & Session History</DialogTitle>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={fetchLoginHistory}
              disabled={loading}
              title="Refresh login history"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <DialogDescription>
            Review your active session and authentication history across devices.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pt-3 space-y-4 pr-1">
          {/* Always Display Current Active Session */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Current Active Session
            </h4>
            <div className="flex items-start justify-between p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <CurrentDeviceIcon className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">
                      {currentClient.deviceLabel}
                    </span>
                    <Badge className="bg-emerald-600 hover:bg-emerald-700 text-[10px] h-5 px-1.5 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      Active Now
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                    <span>{currentClient.os} · {currentClient.browser}</span>
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Authorized (This Device)
                    </span>
                  </div>
                </div>
              </div>
              <Badge variant="outline" className="text-xs text-emerald-700 border-emerald-300 dark:text-emerald-400">
                This Device
              </Badge>
            </div>
          </div>

          {/* Historical Events & Other Sessions */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Activity History & Other Devices
            </h4>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm">Loading security history...</p>
              </div>
            ) : events.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 px-4 text-center border rounded-lg bg-muted/20">
                <Shield className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="text-sm font-medium text-foreground">No other active devices or events recorded</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Sign-ins, failed attempts, and logins from other browsers or devices will automatically appear here.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[260px] pr-2">
                <div className="space-y-2.5">
                  {events.map((event) => {
                    const DeviceIcon = getDeviceIcon(event.device_type);
                    const isCurrent = Boolean(currentSessionId && event.session_id === currentSessionId);
                    const isFailed = event.event_type === "sign_in_failed";
                    const isSignOut = event.event_type === "sign_out";
                    const isSuccess = !isFailed && !isSignOut;
                    const eventDate = new Date(event.created_at || event.last_seen_at);

                    return (
                      <div
                        key={event.id}
                        className={`flex items-start justify-between p-3 rounded-lg border transition-colors ${
                          isCurrent
                            ? "bg-primary/5 border-primary/30"
                            : "bg-card border-border hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              isCurrent
                                ? "bg-primary/15 text-primary"
                                : isFailed
                                ? "bg-destructive/10 text-destructive"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <DeviceIcon className="h-4 w-4" />
                          </div>
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-foreground">
                                {event.device_label || "Unknown Device"}
                              </span>
                              {isCurrent && (
                                <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 text-[10px] h-5 px-1.5">
                                  Current Session
                                </Badge>
                              )}
                              {isFailed && (
                                <Badge variant="destructive" className="text-[10px] h-5 px-1.5">
                                  Failed Attempt
                                </Badge>
                              )}
                              {isSignOut && (
                                <Badge variant="secondary" className="text-[10px] h-5 px-1.5">
                                  Signed Out
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                              <span>{[event.os, event.browser].filter(Boolean).join(" · ") || "Web Session"}</span>
                              {event.ip_address && (
                                <span className="flex items-center gap-1">
                                  <Globe className="h-3 w-3" />
                                  {event.ip_address}
                                </span>
                              )}
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {relativeTime(eventDate)} ({eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 pl-2">
                          {isSuccess && (
                            <div className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Authorized</span>
                            </div>
                          )}
                          {isFailed && (
                            <div className="flex items-center gap-1 text-xs text-destructive font-medium">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Blocked</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>

        <Separator className="my-3" />

        <div className="flex items-center justify-between gap-3 pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOutOthers}
            disabled={signingOutOthers || loading}
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            {signingOutOthers ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="mr-2 h-4 w-4" />
            )}
            Sign Out All Other Sessions
          </Button>
          <Button variant="default" size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
