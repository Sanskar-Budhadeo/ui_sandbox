import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInDays, formatDistanceToNow, isAfter, startOfDay, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import type { WeatherData } from "@/hooks/useWeatherData";


interface InsightItem {
  id?: string;
  title?: string;
  summary?: string;
  description?: string;
  category?: string;
  readTime?: string;
}

interface MobileDashboardRedesignProps {
  uid?: string;
  firstName: string;
  skinAnalyses: any[];
  hairAnalyses: any[];
  medicineScans: any[];
  cosmeticScans: any[];
  weatherData?: WeatherData | null;
  insights?: InsightItem[];
}

interface MyDayData {
  steps: number;
  sleep: number;
  mood: number | null;
  waterMl: number;
  waterGoal: number;
  stepsGoal: number;
}

const MOOD_LABELS = ["Low", "Meh", "Okay", "Good", "Great"];
const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOfTodayISO(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export const MobileDashboardRedesign: React.FC<MobileDashboardRedesignProps> = ({
  uid,
  firstName,
  skinAnalyses,
  hairAnalyses,
  medicineScans,
  cosmeticScans,
  weatherData,
  insights = [],
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Interactive UI state
  const [openPopover, setOpenPopover] = useState<"humidity" | "profile" | null>(null);
  const [articleOpen, setArticleOpen] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({
    insight: true,
  });
  const [localWaterDelta, setLocalWaterDelta] = useState(0);

  const toggleCard = (key: string) => {
    setOpenCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Real My Day data (same Supabase tables & queryKey as MyDayCard.tsx)
  const day = todayStr();
  const { data: myDay } = useQuery<MyDayData>({
    queryKey: ["ls-myday", uid, day],
    enabled: !!uid,
    queryFn: async () => {
      const db = supabase as any;
      const [dailyRes, waterRes, goalsRes] = await Promise.all([
        db.from("lifestyle_daily").select("steps,sleep_hours,mood").eq("user_id", uid).eq("day", day).maybeSingle(),
        db.from("lifestyle_water_logs").select("amount_ml").eq("user_id", uid).gte("logged_at", startOfTodayISO()),
        db.from("lifestyle_goals").select("water_goal_ml,steps_goal").eq("user_id", uid).maybeSingle(),
      ]);

      const waterMl = (waterRes.data ?? []).reduce(
        (sum: number, row: { amount_ml?: number }) => sum + (Number(row.amount_ml) || 0),
        0
      );

      return {
        steps: Number(dailyRes.data?.steps) || 0,
        sleep: Number(dailyRes.data?.sleep_hours) || 0,
        mood: dailyRes.data?.mood ?? null,
        waterMl,
        waterGoal: Number(goalsRes.data?.water_goal_ml) || 2500,
        stepsGoal: Number(goalsRes.data?.steps_goal) || 8000,
      };
    },
  });

  // Featured education article for the AI Insight card
  const { data: featuredArticle } = useQuery<{
    title?: string;
    summary?: string;
    content?: string;
    body?: string;
    url?: string;
    read_time?: string;
  } | null>({
    queryKey: ["consumer-featured-article"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const db = supabase as any;
      const { data, error } = await db
        .from("education_content")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) return null;
      return data ?? null;
    },
  });

  const addWaterMutation = useMutation({
    mutationFn: async () => {
      if (!uid) return;
      const db = supabase as any;
      const { error } = await db.from("lifestyle_water_logs").insert({
        user_id: uid,
        amount_ml: 250,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setLocalWaterDelta(0);
      navigator.vibrate?.(15);
      queryClient.invalidateQueries({
        predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("ls-"),
      });
      toast({ title: "+250 ml water added" });
    },
    onError: () => {
      // Keep local optimistic increment in offline/sandbox mode
      toast({ title: "+250 ml water logged" });
    },
  });

  const handleAddWater = () => {
    setLocalWaterDelta((prev) => prev + 250);
    setOpenCards((prev) => ({ ...prev, water: true }));
    if (uid) {
      addWaterMutation.mutate();
    }
  };

  // Derived My Day metrics
  const waterMl = (myDay?.waterMl ?? 0) + localWaterDelta;
  const waterGoal = myDay?.waterGoal ?? 2500;
  const steps = myDay?.steps ?? 0;
  const stepsGoal = myDay?.stepsGoal ?? 8000;
  const sleep = myDay?.sleep ?? 0;
  const mood = myDay?.mood ?? null;

  const waterPct = Math.min(100, Math.round((waterMl / waterGoal) * 100));
  const stepsPct = Math.min(100, Math.round((steps / stepsGoal) * 100));
  const sleepPct = Math.min(100, Math.round((sleep / 8) * 100));
  const myDayDoneCount = [
    waterPct >= 100 || waterMl >= 250,
    stepsPct >= 100,
    sleepPct >= 87,
    mood !== null,
  ].filter(Boolean).length;

  // Derived scores, weekly stats, streak & recent activity
  const latestSkin = skinAnalyses[0];
  const skinScore: number | null =
  latestSkin?.overall_health_score ?? latestSkin?.overall_score ?? latestSkin?.score ?? null;

  const allActivities = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      score: number | null;
      createdAt: Date;
      path: string;
    }> = [];

    skinAnalyses.forEach((s) => {
      items.push({
        id: `skin-${s.id}`,
        title: "Skin Analysis",
        score: s.overall_health_score ?? s.overall_score ?? s.score ?? null,
        createdAt: new Date(s.created_at),
        path: `/skin-analysis/${s.id}`,
      });
    });
    hairAnalyses.forEach((h) => {
      items.push({
        id: `hair-${h.id}`,
        title: "Hair Analysis",
        score: h.overall_health_score ?? h.overall_score ?? h.score ?? null,
        createdAt: new Date(h.created_at),
        path: `/hair-analysis/${h.id}`,
      });
    });
    medicineScans.forEach((m) => {
      const report = Array.isArray(m.reports) ? m.reports[0] : m.reports;
      items.push({
        id: `med-${m.id}`,
        title: m.product_name || "Medicine Scan",
        score: report?.safety_score ?? null,
        createdAt: new Date(m.created_at),
        path: report?.id ? `/medicine-analysis/${report.id}` : "/reports",
      });
    });
    cosmeticScans.forEach((c) => {
      const report = Array.isArray(c.reports) ? c.reports[0] : c.reports;
      items.push({
        id: `cos-${c.id}`,
        title: c.product_name || "Cosmetic Scan",
        score: report?.safety_score ?? null,
        createdAt: new Date(c.created_at),
        path: report?.id ? `/cosmetic-analysis/${report.id}` : "/reports",
      });
    });

    return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [skinAnalyses, hairAnalyses, medicineScans, cosmeticScans]);

  const weeklyScanCount = useMemo(() => {
    const weekAgo = subDays(new Date(), 7);
    return allActivities.filter((a) => isAfter(a.createdAt, weekAgo)).length;
  }, [allActivities]);

  const latestActivity = allActivities[0] ?? null;

  // 7-day Monday-Sunday activity dots + streak calculation
  const { streakDays, weekCompleted } = useMemo(() => {
    const activeDayKeys = new Set(
      allActivities.map((a) => startOfDay(a.createdAt).toISOString().slice(0, 10))
    );
    const today = startOfDay(new Date());
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const key = subDays(today, i).toISOString().slice(0, 10);
      if (activeDayKeys.has(key)) streak++;
      else break;
    }

    // Current week Mon..Sun
    const jsDay = today.getDay(); // 0=Sun..6=Sat
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const monday = subDays(today, mondayOffset);
    const completed = DAY_LABELS.map((_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return activeDayKeys.has(d.toISOString().slice(0, 10));
    });

    return { streakDays: Math.max(streak, allActivities.length > 0 ? 1 : 0), weekCompleted: completed };
  }, [allActivities]);

  // Reminders derived from scan recency + humidity
  const reminders = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      detail: string;
      badge: string;
      tone: "emerald" | "amber";
      path?: string;
    }> = [];

    const lastSkinDate = latestSkin?.created_at ? new Date(latestSkin.created_at) : null;
    const daysSinceSkin = lastSkinDate ? differenceInDays(new Date(), lastSkinDate) : null;

    if (daysSinceSkin === null) {
      list.push({
        id: "skin-start",
        title: "First Skin Scan",
        detail: "Establish your baseline barrier score",
        badge: "Start",
        tone: "emerald",
        path: "/scan?mode=skin",
      });
    } else if (daysSinceSkin > 14) {
      list.push({
        id: "skin-check",
        title: "Skin Check-in",
        detail: `${daysSinceSkin} days since your last scan`,
        badge: "Due",
        tone: "emerald",
        path: "/scan?mode=skin",
      });
    } else {
      list.push({
        id: "evening-routine",
        title: "Evening Routine",
        detail: "Cleanse & apply active treatment",
        badge: "Tonight",
        tone: "emerald",
      });
    }

    const humidity = (weatherData as any)?.humidity;
    if (typeof humidity === "number" && humidity <= 40) {
      list.push({
        id: "barrier-cream",
        title: "Barrier Cream",
        detail: `Low humidity (${humidity}%) protection`,
        badge: "9:30 PM",
        tone: "amber",
      });
    } else if (hairAnalyses[0]?.created_at && differenceInDays(new Date(), new Date(hairAnalyses[0].created_at)) > 21) {
      list.push({
        id: "hair-check",
        title: "Hair & Scalp Scan",
        detail: "Track follicle and scalp progress",
        badge: "Due",
        tone: "amber",
        path: "/scan?mode=hair",
      });
    } else {
      list.push({
        id: "hydration-lock",
        title: "Barrier Cream",
        detail: "Lock in moisture before sleep",
        badge: "9:30 PM",
        tone: "amber",
      });
    }

    return list.slice(0, 2);
  }, [latestSkin, hairAnalyses, weatherData]);

  // Featured AI Insight (real education_content article when available)
  const featuredInsight = {
    title: featuredArticle?.title || insights[0]?.title || "Scalp & follicle barrier synergy",
    subtitle: featuredArticle?.read_time
      ? `${featuredArticle.read_time} →`
      : skinScore
        ? `For your Skin ${skinScore} profile • 2 min read →`
        : "Personalized to your profile • 2 min read →",
    body:
      featuredArticle?.content ||
      featuredArticle?.body ||
      featuredArticle?.summary ||
      insights[0]?.summary ||
      insights[0]?.description ||
      (skinScore
        ? `Hair wellness depends directly on the underlying scalp skin barrier. With your Skin score steady at ${skinScore}, pairing tonight's routine with a gentle barrier cream helps lock in moisture.`
        : "Your skin and scalp share the same protective lipid barrier. Complete a quick skin or hair scan to unlock cross-analysis insights tailored to your routine."),
    url: featuredArticle?.url || null,
  };

  const handleEnableNotifications = async () => {
    if (typeof Notification !== "undefined" && Notification.requestPermission) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setNotifEnabled(true);
        toast({ title: "Notifications enabled" });
        return;
      }
    }
    setNotifEnabled(true);
  };

  const handleEnableLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        () => {
          toast({ title: "Location updated for local skin & humidity tips" });
          setOpenPopover(null);
        },
        () => {
          toast({ title: "Location permission unavailable", variant: "destructive" });
        }
      );
    }
  };

  const isNavActive = (path: string) =>
    path === "/dashboard"
      ? location.pathname === "/dashboard" || location.pathname === "/"
      : location.pathname.startsWith(path);

  const humidityValue = (weatherData as any)?.humidity as number | undefined;
  const showLowHumidity = typeof humidityValue === "number" ? humidityValue <= 45 : true;

  return (
    <div
      className="min-h-screen w-full font-sans text-[#152920] antialiased select-none"
      style={{
        background:
          "radial-gradient(circle at 12% 10%, rgb(232, 244, 236) 0%, transparent 45%), radial-gradient(circle at 90% 40%, rgb(245, 236, 224) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgb(229, 240, 238) 0%, transparent 50%), rgb(248, 246, 242)",
      }}
      onClick={() => openPopover && setOpenPopover(null)}
    >
      {/* Ambient Top Glow & Frosted Header */}
      <header className="fixed top-0 left-0 right-0 z-40 pt-[env(safe-area-inset-top,0px)] bg-[#F8F6F2]/80 backdrop-blur-xl">
        <div className="h-14 px-5 flex items-center justify-between relative max-w-md mx-auto">
          {/* Brand Lockup */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/90 ring-1 ring-[#0f281e]/10 flex items-center justify-center shadow-sm overflow-hidden">
              <img
                src={MEDIKNO_LOGO_URL}
                alt="Medikno"
                className="w-5 h-5 object-contain"
              />
            </div>
            <span className="font-semibold tracking-tight text-[17px] text-[#003824]">Medikno</span>
          </div>

          {/* Right Controls: Ambient Humidity Pill & Profile/Alerts */}
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {showLowHumidity && (
              <button
                type="button"
                aria-label="Environmental humidity guidance"
                onClick={() => setOpenPopover((p) => (p === "humidity" ? null : "humidity"))}
                className="h-8 px-2.5 rounded-full bg-[#fef3c7]/90 text-[#925400] text-[11px] font-semibold flex items-center gap-1 shadow-sm hover:bg-[#fef3c7] active:scale-95 transition-all"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                </svg>
                <span>{typeof humidityValue === "number" ? `${humidityValue}%` : "Dry"}</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Profile, notifications, and plan"
              onClick={() => setOpenPopover((p) => (p === "profile" ? null : "profile"))}
              className="relative w-8 h-8 rounded-full bg-white/80 backdrop-blur-md flex items-center justify-center text-[#006948] hover:bg-white active:scale-95 transition-all shadow-sm"
            >
              <svg className="w-4 h-4 text-[#006948]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              {!notifEnabled && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#f43f5e] ring-2 ring-white" />
              )}
            </button>
          </div>

          {/* Popover: Environmental Humidity Guidance */}
          {openPopover === "humidity" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-14 right-5 w-64 p-4 rounded-[1.5rem] bg-white/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.08)] z-50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-xl bg-[#fef3c7] text-[#d97706] flex items-center justify-center flex-shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                    </svg>
                  </span>
                  <span className="text-[13px] font-semibold text-[#0f281e]">
                    {typeof humidityValue === "number" ? `Low Humidity (${humidityValue}%)` : "Low Humidity"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="text-[#7a9587] hover:text-[#0f281e] text-xs font-medium px-1"
                >
                  ✕
                </button>
              </div>
              <p className="text-[12px] text-[#4e6b5c] mt-2 leading-relaxed">
                {(weatherData as any)?.skincareAdvice?.tip ||
                  "Use a humidifier and apply barrier cream to protect skin hydration."}
              </p>
              <button
                type="button"
                onClick={handleEnableLocation}
                className="mt-3 w-full py-2 px-3 rounded-xl bg-[#e6f5ee] text-[#006948] text-[11px] font-semibold flex items-center justify-center gap-1.5 hover:bg-[#d7f0e0] transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M12 21s-6-5.686-6-10a6 6 0 1 1 12 0c0 4.314-6 10-6 10z" />
                  <circle cx="12" cy="11" r="2" />
                </svg>
                <span>Enable location</span>
              </button>
            </div>
          )}

          {/* Popover: Notifications & Plan */}
          {openPopover === "profile" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-14 right-5 w-64 p-4 rounded-[1.5rem] bg-white/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.08)] z-50 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#0f281e]">{firstName} • Free Plan</span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="text-[#7a9587] hover:text-[#0f281e] text-xs font-medium px-1"
                >
                  ✕
                </button>
              </div>
              <div className="p-3 rounded-2xl bg-[#f8f6f2] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[12px] font-semibold text-[#0f281e] block">Notifications</span>
                  <span className="text-[11px] text-[#698476] block truncate">Reports &amp; reminders</span>
                </div>
                <button
                  type="button"
                  onClick={handleEnableNotifications}
                  className={`px-2.5 py-1 rounded-full text-white text-[11px] font-medium flex-shrink-0 transition-colors ${
                    notifEnabled ? "bg-[#10b981]" : "bg-[#006948]"
                  }`}
                >
                  {notifEnabled ? "Enabled" : "Turn on"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  navigate("/profile");
                }}
                className="p-3 rounded-2xl bg-[#fdf2f4] flex items-center justify-between gap-2 text-left hover:bg-[#fce7eb] transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-[12px] font-semibold text-[#9f1239] block">1 Scan / mo</span>
                  <span className="text-[11px] text-[#be123c] block truncate">Unlock unlimited AI</span>
                </div>
                <span className="text-[11px] font-semibold text-[#e11d48] flex-shrink-0">Upgrade →</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-4">
        {/* Greeting + Editorial Serif Insight */}
        <section className="flex flex-col gap-2.5 px-1">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold tracking-widest uppercase text-[#3f594b]">
              {getGreeting()}
            </span>
            <h1 className="text-[28px] font-bold tracking-tight text-[#0f281e] leading-none">{firstName}</h1>
            <p className="font-serif text-[16px] leading-snug text-[#2c473a] mt-1">
              {skinScore !== null ? (
                <>
                  Your skin barrier is{" "}
                  <span className="italic text-[#006948] font-medium">steady at {skinScore}</span> — a calm
                  moment for your routine.
                </>
              ) : (
                <>
                  Ready to check in —{" "}
                  <span className="italic text-[#006948] font-medium">start a quick scan</span> to personalize
                  your daily insights.
                </>
              )}
            </p>
          </div>

          {/* Clickable AI Insight Article Link */}
          <button
            type="button"
            onClick={() => {
              if (featuredInsight.url) {
                window.open(featuredInsight.url, "_blank", "noopener,noreferrer");
              } else {
                setArticleOpen(true);
              }
            }}
            className="group w-full text-left block p-3 rounded-2xl bg-white/75 backdrop-blur-md shadow-[0_4px_18px_rgba(0,0,0,0.02)] hover:bg-white/95 active:scale-[0.99] transition-all duration-300 cursor-pointer overflow-hidden"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                  <path
                    d="M12 2a7 7 0 0 1 7 7c0 2.6-1.4 4.8-3.5 6v2a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 8.5 17v-2C6.4 13.8 5 11.6 5 9a7 7 0 0 1 7-7z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path d="M9.5 21h5" strokeLinecap="round" />
                </svg>
              </span>
              <p className="text-[12px] font-semibold text-[#0f281e] truncate flex-1 group-hover:text-[#006948] transition-colors">
                {featuredInsight.title}
              </p>
              <span className="text-[10px] font-semibold text-[#006948] px-2 py-0.5 rounded-full bg-[#e6f5ee] flex-shrink-0 flex items-center gap-1">
                <span>Article</span>
                <svg
                  className="w-2.5 h-2.5 transition-transform group-hover:translate-x-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M7 17L17 7M7 7h10v10" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <p className="text-[11px] text-[#4a6557] mt-1.5 pl-9 leading-snug">{featuredInsight.subtitle}</p>
          </button>
        </section>

        {/* Reminders Section */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">Reminders</span>
            <span className="text-[11px] font-medium text-[#4a6557]">{reminders.length} upcoming</span>
          </div>

          <div className="p-3.5 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-2.5">
            {reminders.map((rem, idx) => {
              const isOpen = !!openCards[`rem-${rem.id}`];
              return (
                <React.Fragment key={rem.id}>
                  {idx > 0 && <div className="h-px bg-[#0f281e]/5 mx-1" />}
                  <div
                    onClick={() => {
                      if (rem.path && isOpen) navigate(rem.path);
                      else toggleCard(`rem-${rem.id}`);
                    }}
                    className="group flex items-center justify-between gap-3 p-2 -m-1 rounded-2xl hover:bg-[#f8f6f2]/80 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          rem.tone === "emerald"
                            ? "bg-[#e6f5ee] text-[#006948]"
                            : "bg-[#fef3c7] text-[#925400]"
                        }`}
                      >
                        {rem.tone === "emerald" ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="9" />
                            <polyline points="12 7 12 12 15 14" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <div className="min-w-0">
                        <span className="text-[13px] font-semibold text-[#0f281e] block truncate">{rem.title}</span>
                        <span
                          className={`text-[11px] text-[#4a6557] block truncate transition-all duration-300 ${
                            isOpen
                              ? "max-h-6 opacity-100"
                              : "max-h-0 opacity-0 group-hover:max-h-6 group-hover:opacity-100"
                          }`}
                        >
                          {rem.detail}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] px-2.5 py-1 rounded-full flex-shrink-0 ${
                        rem.tone === "emerald"
                          ? "font-semibold text-[#006948] bg-[#e6f5ee]"
                          : "font-medium text-[#4a6557] bg-[#f8f6f2]"
                      }`}
                    >
                      {rem.badge}
                    </span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Streak + Weekly Stats & Recent Activity */}
        <section className="flex flex-col gap-3">
          {/* Front & Center Streak Card */}
          <div
            onClick={() => toggleCard("streak")}
            className="group p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] hover:bg-white/95 transition-all duration-300 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-[#fef3c7] text-[#925400] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                    <path
                      d="M12 2c1 3 4 5 4 9a4 4 0 1 1-8 0c0-2 1-3.5 2-5 0 1.5 1 2 2 2 0-2 0-4 0-6z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <div className="min-w-0">
                  <span className="text-[14px] font-bold text-[#0f281e] block whitespace-nowrap">
                    {streakDays}-Day Streak
                  </span>
                  <span
                    className={`text-[11px] text-[#4a6557] block transition-all duration-300 ${
                      openCards.streak
                        ? "max-h-6 opacity-100"
                        : "max-h-0 opacity-0 group-hover:max-h-6 group-hover:opacity-100"
                    }`}
                  >
                    {streakDays < 3 ? `${3 - streakDays} more days to milestone` : "Great consistency!"}
                  </span>
                </div>
              </div>

              {/* Minimalist 7-Day Dots */}
              <div className="flex items-center gap-1 flex-shrink-0" aria-label="Weekly streak progress">
                {DAY_LABELS.map((label, i) => (
                  <span
                    key={`${label}-${i}`}
                    className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center ${
                      weekCompleted[i]
                        ? "bg-[#006948] text-white font-bold"
                        : "bg-[#f1efe9] text-[#4a6557] font-medium"
                    }`}
                  >
                    {weekCompleted[i] ? "✓" : label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Weekly Statistics (Left) & Recent Activity (Right) */}
          <div className="grid grid-cols-2 gap-3">
            {/* Weekly Statistics */}
            <div
              onClick={() => navigate("/reports")}
              className="group p-3.5 rounded-[1.4rem] bg-white/75 backdrop-blur-sm flex flex-col justify-between active:scale-[0.98] transition-all duration-300 hover:bg-white/95 cursor-pointer shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl bg-[#e7f4fb] text-[#0284c7] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <line strokeLinecap="round" x1="18" x2="18" y1="20" y2="8" />
                    <line strokeLinecap="round" x1="12" x2="12" y1="20" y2="4" />
                    <line strokeLinecap="round" x1="6" x2="6" y1="20" y2="13" />
                  </svg>
                </span>
                <span className="text-[11px] font-bold text-[#0369a1]">
                  {weeklyScanCount} {weeklyScanCount === 1 ? "Scan" : "Scans"}
                </span>
              </div>
              <div className="mt-2.5 min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate transition-transform duration-300 group-hover:-translate-y-0.5">
                  This Week
                </span>
                <span className="text-[11px] text-[#4a6557] block truncate">Full Report →</span>
              </div>
            </div>

            {/* Recent Activity */}
            <div
              onClick={() => navigate(latestActivity ? latestActivity.path : "/scan")}
              className="group p-3.5 rounded-[1.4rem] bg-white/75 backdrop-blur-sm flex flex-col justify-between active:scale-[0.98] transition-all duration-300 hover:bg-white/95 cursor-pointer shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl bg-[#eaf7ee] text-[#006948] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15 14" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {latestActivity?.score != null && (
                  <span className="text-[11px] font-bold text-[#006948] px-2 py-0.5 rounded-full bg-[#e6f5ee]">
                    {Math.round(latestActivity.score)}
                  </span>
                )}
              </div>
              <div className="mt-2.5 min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate transition-transform duration-300 group-hover:-translate-y-0.5">
                  {latestActivity ? latestActivity.title : "No Scans Yet"}
                </span>
                <span className="text-[11px] text-[#4a6557] block truncate">
                  {latestActivity
                    ? formatDistanceToNow(latestActivity.createdAt, { addSuffix: true })
                    : "Tap to scan →"}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Daily Rhythm (My Day): Horizontal Compact Carousel */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">My Day</span>
            <span className="text-[11px] font-medium text-[#4a6557]">{myDayDoneCount} of 4 done</span>
          </div>

          <div className="flex gap-3 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden -mx-5 px-5 py-0.5">
            {/* Water (Interactive +250ml on tap) */}
            <button
              type="button"
              onClick={handleAddWater}
              className="group flex-shrink-0 w-[108px] p-3 rounded-2xl bg-white/75 backdrop-blur-md flex flex-col justify-between text-left active:scale-95 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:bg-white/95"
            >
              <div className="flex items-center justify-between w-full">
                <span className="w-8 h-8 rounded-xl bg-[#e6f4ff] text-[#0284c7] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M8.5 14a3.5 3.5 0 0 0 5 0" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="text-[11px] font-bold text-[#0284c7]">
                  {waterMl > 0 ? `${(waterMl / 1000).toFixed(2).replace(/\.?0+$/, "")}L` : "+250ml"}
                </span>
              </div>
              <div className="mt-2.5 w-full">
                <span className="text-[11px] font-medium text-[#0f281e] block truncate">Water</span>
                <div className="w-full h-1.5 bg-[#e2ecf5] rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#0284c7] rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(10, waterPct)}%` }}
                  />
                </div>
              </div>
            </button>

            {/* Steps */}
            <button
              type="button"
              onClick={() => navigate("/lifestyle")}
              className="group flex-shrink-0 w-[108px] p-3 rounded-2xl bg-white/75 backdrop-blur-md flex flex-col justify-between text-left active:scale-95 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:bg-white/95"
            >
              <div className="flex items-center justify-between w-full">
                <span className="w-8 h-8 rounded-xl bg-[#eaf7ee] text-[#006948] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <path d="M3 12h4l3-8 4 16 3-8h4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="text-[11px] font-bold text-[#006948]">
                  {steps > 0 ? (steps >= 1000 ? `${(steps / 1000).toFixed(1)}k` : steps) : "0"}
                </span>
              </div>
              <div className="mt-2.5 w-full">
                <span className="text-[11px] font-medium text-[#0f281e] block truncate">Steps</span>
                <div className="w-full h-1.5 bg-[#d7f0e0] rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#10b981] rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(8, stepsPct)}%` }}
                  />
                </div>
              </div>
            </button>

            {/* Sleep */}
            <button
              type="button"
              onClick={() => navigate("/lifestyle")}
              className="group flex-shrink-0 w-[108px] p-3 rounded-2xl bg-white/75 backdrop-blur-md flex flex-col justify-between text-left active:scale-95 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:bg-white/95"
            >
              <div className="flex items-center justify-between w-full">
                <span className="w-8 h-8 rounded-xl bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="text-[11px] font-bold text-[#4f46e5]">
                  {sleep > 0 ? `${sleep}h` : "Log"}
                </span>
              </div>
              <div className="mt-2.5 w-full">
                <span className="text-[11px] font-medium text-[#0f281e] block truncate">Sleep</span>
                <div className="w-full h-1.5 bg-[#e7ebff] rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#6366f1] rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(8, sleepPct)}%` }}
                  />
                </div>
              </div>
            </button>

            {/* Mood */}
            <button
              type="button"
              onClick={() => navigate("/lifestyle")}
              className="group flex-shrink-0 w-[108px] p-3 rounded-2xl bg-white/75 backdrop-blur-md flex flex-col justify-between text-left active:scale-95 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:bg-white/95"
            >
              <div className="flex items-center justify-between w-full">
                <span className="w-8 h-8 rounded-xl bg-[#fef3c7] text-[#925400] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9" strokeLinecap="round" />
                    <path d="M8 12c1.5 2 6.5 2 8 0" strokeLinecap="round" />
                    <circle cx="9" cy="9" fill="currentColor" r="1" />
                    <circle cx="15" cy="9" fill="currentColor" r="1" />
                  </svg>
                </span>
                <span className="text-[11px] font-bold text-[#925400]">
                  {mood !== null ? MOOD_LABELS[Math.max(0, Math.min(4, mood - 1))] : "Log"}
                </span>
              </div>
              <div className="mt-2.5 w-full">
                <span className="text-[11px] font-medium text-[#0f281e] block truncate">Mood</span>
                <div className="w-full h-1.5 bg-[#faebd0] rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#d97706] rounded-full transition-all duration-500"
                    style={{ width: mood !== null ? "100%" : "8%" }}
                  />
                </div>
              </div>
            </button>
          </div>
        </section>
      </main>

      {/* Fluid Floating Pill Dock Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-4 left-0 right-0 max-w-sm mx-auto z-50 px-5 pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="flex justify-around items-center h-14 rounded-full bg-white/80 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
          {/* Home */}
          <button
            type="button"
            aria-label="Home"
            aria-current={isNavActive("/dashboard") ? "page" : undefined}
            onClick={() => navigate("/dashboard")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/dashboard")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#5a7667] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path
                d="M3 10.5l9-7.5 9 7.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-4.5h-2v4.5A1.5 1.5 0 0 1 9.5 21h-5A1.5 1.5 0 0 1 3 19.5z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Scan Lens */}
          <button
            type="button"
            aria-label="Scan"
            onClick={() => navigate("/scan")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/scan")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#5a7667] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <path d="M4 8V6a2 2 0 0 1 2-2h2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M16 4h2a2 2 0 0 1 2 2v2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M20 16v2a2 2 0 0 1-2 2h-2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M8 20H6a2 2 0 0 1-2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
          </button>

          {/* Reports */}
          <button
            type="button"
            aria-label="Reports"
            onClick={() => navigate("/reports")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/reports")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#5a7667] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <path d="M18 20V10" strokeLinecap="round" />
              <path d="M12 20V4" strokeLinecap="round" />
              <path d="M6 20v-6" strokeLinecap="round" />
            </svg>
          </button>

          {/* Profile / Settings */}
          <button
            type="button"
            aria-label="Profile and settings"
            onClick={() => navigate("/profile")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/profile")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#5a7667] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <line strokeLinecap="round" x1="4" x2="20" y1="7" y2="7" />
              <circle cx="9" cy="7" r="2.2" />
              <line strokeLinecap="round" x1="4" x2="20" y1="17" y2="17" />
              <circle cx="15" cy="17" r="2.2" />
            </svg>
          </button>
        </div>
      </nav>

      {/* Minimal Frosted Article Reader Modal */}
      {articleOpen && (
        <div
          onClick={() => setArticleOpen(false)}
          className="fixed inset-0 z-50 bg-[#0f281e]/20 backdrop-blur-sm flex items-end justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[1.75rem] bg-white/95 backdrop-blur-xl p-5 shadow-[0_16px_40px_rgba(0,0,0,0.12)] flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-[#006948] px-2.5 py-0.5 rounded-full bg-[#e6f5ee]">
                AI Insight • 2 min read
              </span>
              <button
                type="button"
                onClick={() => setArticleOpen(false)}
                className="w-7 h-7 rounded-full bg-[#f8f6f2] text-[#4a6557] hover:text-[#0f281e] text-xs font-semibold flex items-center justify-center"
              >
                ✕
              </button>
            </div>
            <h2 className="text-lg font-bold text-[#0f281e] leading-snug">{featuredInsight.title}</h2>
            <p className="text-[13px] text-[#3f594b] leading-relaxed">{featuredInsight.body}</p>
          </div>
        </div>
      )}
    </div>
  );
};