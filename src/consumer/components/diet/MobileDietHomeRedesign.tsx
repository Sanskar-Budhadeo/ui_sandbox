import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";

export interface DietTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
}

export interface DietMealItem {
  id: string;
  photo_url?: string | null;
  name: string;
  consumed_at?: string | null;
  cuisine?: string | null;
  total_kcal?: number | null;
}

export interface DietTrendPoint {
  label: string;
  kcal: number;
}

interface MobileDietHomeRedesignProps {
  profile?: {
    daily_kcal_goal?: number | null;
    protein_goal_g?: number | null;
    carbs_goal_g?: number | null;
    fat_goal_g?: number | null;
  } | null;
  totals: DietTotals;
  meals: DietMealItem[];
  trend: DietTrendPoint[];
  isLoading: boolean;
  onRemoveMeal: (id: string) => void;
}

const RING_CIRCUMFERENCE = 138.2; // 2 * PI * 22

export const MobileDietHomeRedesign: React.FC<MobileDietHomeRedesignProps> = ({
  profile,
  totals,
  meals,
  trend,
  isLoading,
  onRemoveMeal,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [nutrientsOpen, setNutrientsOpen] = useState(false);
  const [mealSheetOpen, setMealSheetOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [showPortionsTag, setShowPortionsTag] = useState(false);
  const [showGoalMeta, setShowGoalMeta] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

  const kcalGoal = Number(profile?.daily_kcal_goal) || 2000;
  const proteinGoal = Number(profile?.protein_goal_g) || 50;
  const carbsGoal = Number(profile?.carbs_goal_g) || 275;
  const fatGoal = Number(profile?.fat_goal_g) || 78;
  const fiberGoal = 25;
  const sugarLimit = 25;
  const sodiumLimitMg = 2300;

  const kcal = Math.round(totals.kcal || 0);
  const kcalPct = Math.min(100, Math.round((kcal / kcalGoal) * 100));
  const ringOffset = RING_CIRCUMFERENCE * (1 - kcalPct / 100);

  const nutrients = [
    {
      label: "Protein",
      value: `${Math.round(totals.protein || 0)}`,
      target: `${proteinGoal}g`,
      pct: Math.min(100, Math.round(((totals.protein || 0) / proteinGoal) * 100)),
      barColor: "bg-[#006948]",
    },
    {
      label: "Carbs",
      value: `${Math.round(totals.carbs || 0)}`,
      target: `${carbsGoal}g`,
      pct: Math.min(100, Math.round(((totals.carbs || 0) / carbsGoal) * 100)),
      barColor: "bg-[#0369a1]",
    },
    {
      label: "Fat",
      value: `${Math.round(totals.fat || 0)}`,
      target: `${fatGoal}g`,
      pct: Math.min(100, Math.round(((totals.fat || 0) / fatGoal) * 100)),
      barColor: "bg-[#925400]",
    },
    {
      label: "Fiber",
      value: `${Math.round(totals.fiber || 0)}`,
      target: `${fiberGoal}g`,
      pct: Math.min(100, Math.round(((totals.fiber || 0) / fiberGoal) * 100)),
      barColor: "bg-[#006948]",
    },
    {
      label: "Sugar",
      value: `${Math.round(totals.sugar || 0)}`,
      target: `${sugarLimit}g`,
      pct: Math.min(100, Math.round(((totals.sugar || 0) / sugarLimit) * 100)),
      barColor: "bg-[#be123c]",
    },
    {
      label: "Sodium",
      value: `${((totals.sodium || 0) / 1000).toFixed(1)}`,
      target: "2.3g",
      pct: Math.min(100, Math.round(((totals.sodium || 0) / sodiumLimitMg) * 100)),
      barColor: "bg-[#4f46e5]",
    },
  ];

  // Fallback 7-day labels if trend is still loading/empty
  const displayTrend: DietTrendPoint[] =
    trend.length > 0
      ? trend.slice(-7)
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => ({ label, kcal: 0 }));

  const maxTrendKcal = Math.max(kcalGoal, ...displayTrend.map((d) => d.kcal || 0));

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

  const isNavActive = (path: string) =>
    path === "/dashboard"
      ? location.pathname === "/dashboard" || location.pathname === "/"
      : path === "/profile"
        ? location.pathname.startsWith("/profile") || location.pathname.startsWith("/diet")
        : location.pathname.startsWith(path);

  return (
    <div
      className="min-h-screen w-full font-sans text-[#152920] antialiased select-none"
      style={{
        background:
          "radial-gradient(circle at 12% 10%, rgb(232, 244, 236) 0%, transparent 45%), radial-gradient(circle at 90% 40%, rgb(245, 236, 224) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgb(229, 240, 238) 0%, transparent 50%), rgb(248, 246, 242)",
      }}
      onClick={() => profileOpen && setProfileOpen(false)}
    >
      {/* Frosted Header (Shell Parity) */}
      <header className="fixed top-0 left-0 right-0 z-40 pt-[env(safe-area-inset-top,0px)] bg-[#F8F6F2]/80 backdrop-blur-xl">
        <div className="h-14 px-5 flex items-center justify-between relative max-w-md mx-auto">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/90 ring-1 ring-[#0f281e]/10 flex items-center justify-center shadow-sm overflow-hidden">
              <img src={MEDIKNO_LOGO_URL} alt="Medikno" className="w-5 h-5 object-contain" />
            </div>
            <span className="font-semibold tracking-tight text-[17px] text-[#003824]">Medikno</span>
          </div>

          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Profile, notifications, and plan"
              onClick={() => setProfileOpen((v) => !v)}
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

          {profileOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-14 right-5 w-64 p-4 rounded-[1.5rem] bg-white/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.08)] z-50 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#0f281e]">Account &amp; Alerts</span>
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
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
                  setProfileOpen(false);
                  navigate("/profile");
                }}
                className="p-3 rounded-2xl bg-[#e6f5ee] flex items-center justify-between gap-2 text-left hover:bg-[#d7f0e0] transition-colors"
              >
                <span className="text-[12px] font-semibold text-[#006948]">Open Profile &amp; Plan</span>
                <span className="text-[11px] font-semibold text-[#006948]">→</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content: Minimalist Diet */}
      <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-3">
        {/* Editorial Header */}
        <section className="flex items-center justify-between px-0.5">
          <h1 className="font-serif text-[26px] leading-tight tracking-tight text-[#0f281e]">Diet</h1>
          <button
            type="button"
            onClick={() => setShowPortionsTag((v) => !v)}
            className="px-3 py-1 rounded-full bg-white/75 backdrop-blur-sm text-[11px] font-medium text-[#3f594b] hover:bg-white transition-colors shadow-[0_2px_10px_rgba(0,0,0,0.02)]"
          >
            <span>{format(new Date(), "EEE, d MMM")}</span>
            {showPortionsTag && <span className="text-[#006948] font-semibold"> · Indian portions</span>}
          </button>
        </section>

        {/* Unified Calories Hero Card */}
        <section className="p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold tracking-wider uppercase text-[#3f594b]">
                Today&apos;s Calories
              </span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-[32px] font-bold tracking-tight text-[#0f281e] tabular-nums leading-none">
                  {isLoading ? "—" : kcal.toLocaleString()}
                </span>
                <span className="text-[12px] font-medium text-[#4a6557]">
                  / {kcalGoal.toLocaleString()} kcal
                </span>
              </div>
            </div>

            {/* Minimalist SVG Ring */}
            <div className="relative w-14 h-14 flex items-center justify-center flex-shrink-0">
              <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                <circle cx="28" cy="28" r="22" fill="none" stroke="#e6ebe8" strokeWidth="4.5" />
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  stroke="#006948"
                  strokeWidth="4.5"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-[12px] font-semibold text-[#0f281e] tabular-nums">{kcalPct}%</span>
            </div>
          </div>

          {/* Expandable Nutrients Trigger */}
          <div className="flex items-center justify-between pt-2 border-t border-[#0f281e]/5">
            <span className="text-[11px] text-[#4a6557]">Macros &amp; micros</span>
            <button
              type="button"
              aria-expanded={nutrientsOpen}
              onClick={() => setNutrientsOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e6f5ee] text-[#006948] text-[11px] font-semibold hover:bg-[#d5efe3] transition-colors"
            >
              <span>Details</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-200 ${nutrientsOpen ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          {/* 6-Nutrient Breakdown */}
          {nutrientsOpen && (
            <div className="pt-1">
              <div className="grid grid-cols-3 gap-x-3 gap-y-2.5">
                {nutrients.map((n) => (
                  <div key={n.label} className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#4a6557]">{n.label}</span>
                    <span className="text-[12px] font-semibold text-[#0f281e] tabular-nums">
                      {n.value} <span className="font-normal text-[#4a6557]">/ {n.target}</span>
                    </span>
                    <div className="h-1 bg-[#e6ebe8] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${n.barColor} rounded-full transition-all duration-500`}
                        style={{ width: `${n.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 7-Day Calorie Tracker */}
        <section
          onClick={() => setShowGoalMeta((v) => !v)}
          className="group p-3.5 rounded-[1.4rem] bg-white/75 backdrop-blur-sm shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex flex-col gap-2.5 cursor-pointer"
        >
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-[#0f281e]">Calorie tracker</span>
            <span
              className={`text-[11px] text-[#4a6557] transition-opacity tabular-nums ${
                showGoalMeta ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              7 days · {kcalGoal.toLocaleString()} goal
            </span>
          </div>

          <div className="relative pt-1 pb-0.5">
            <div className="grid grid-cols-7 gap-1.5 items-end h-12 mb-2 relative">
              <div
                className="absolute left-0 right-0 border-t border-dashed border-[#0f281e]/15 pointer-events-none"
                style={{ bottom: `${Math.round((kcalGoal / maxTrendKcal) * 100)}%` }}
              />
              {displayTrend.map((day, idx) => {
                const isLast = idx === displayTrend.length - 1;
                const barHeight = day.kcal > 0 ? Math.max(12, Math.round((day.kcal / maxTrendKcal) * 100)) : 6;
                return (
                  <div key={`${day.label}-${idx}`} className="flex flex-col items-center justify-end h-full">
                    <div
                      className={`w-3.5 rounded-full transition-all duration-500 ${
                        day.kcal > 0
                          ? isLast
                            ? "bg-[#006948]"
                            : "bg-[#006948]/45"
                          : "bg-[#e6ebe8]"
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-7 text-center text-[11px] font-medium text-[#4a6557]">
              {displayTrend.map((day, idx) => {
                const isLast = idx === displayTrend.length - 1;
                return (
                  <span
                    key={`lbl-${day.label}-${idx}`}
                    className={isLast ? "text-[#006948] font-semibold" : undefined}
                  >
                    {day.label}
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tools & AI (2x2 Grid) */}
        <section className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/diet/blood-test")}
            className="group p-3 rounded-[1.25rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
          >
            <span className="w-8 h-8 rounded-xl bg-[#faebeb] text-[#be123c] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                <path d="M9 3h6M10 3v5l-4.5 9a2 2 0 0 0 1.8 2.9h9.4a2 2 0 0 0 1.8-2.9L14 8V3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="min-w-0">
              <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Blood Test</span>
              <span className="text-[10px] text-[#4a6557] block truncate">Food swaps</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/diet/family-meal")}
            className="group p-3 rounded-[1.25rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
          >
            <span className="w-8 h-8 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                <circle cx="9" cy="7" r="3" />
                <path d="M3 20v-1a5 5 0 0 1 10 0v1" strokeLinecap="round" />
                <circle cx="17" cy="9" r="2.5" />
                <path d="M16 14a4 4 0 0 1 5 3.8V20" strokeLinecap="round" />
              </svg>
            </span>
            <div className="min-w-0">
              <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Family Meal</span>
              <span className="text-[10px] text-[#4a6557] block truncate">Tonight&apos;s plan</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/diet/optimize")}
            className="group p-3 rounded-[1.25rem] bg-white/80 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
          >
            <span className="w-8 h-8 rounded-xl bg-[#fef3c7] text-[#925400] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                <path d="M15 4l5 5L8 21l-5-5L15 4z" strokeLinejoin="round" />
                <path d="M12 7l5 5" strokeLinecap="round" />
              </svg>
            </span>
            <div className="min-w-0">
              <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Optimise AI</span>
              <span className="text-[10px] text-[#4a6557] block truncate">Forecast &amp; tips</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/diet/insights")}
            className="group p-3 rounded-[1.25rem] bg-white/80 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
          >
            <span className="w-8 h-8 rounded-xl bg-[#e6f4ff] text-[#0369a1] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                <path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="min-w-0">
              <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Skin × Diet</span>
              <span className="text-[10px] text-[#4a6557] block truncate">Scan impact</span>
            </div>
          </button>
        </section>

        {/* Today's Intake */}
        <section className="flex flex-col gap-2">
          <div className="px-3.5 py-3 rounded-[1.35rem] bg-white/80 backdrop-blur-sm shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                    <path d="M7 3v7a3 3 0 0 0 6 0V3M10 10v11M17 3v18" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div>
                  <span className="text-[13px] font-semibold text-[#0f281e] block">Today&apos;s Intake</span>
                  <span className="text-[11px] text-[#4a6557] block">
                    {meals.length} {meals.length === 1 ? "meal" : "meals"} logged
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMealSheetOpen(true)}
                className="px-3 py-1.5 rounded-full bg-[#006948] text-white text-[11px] font-semibold hover:bg-[#004d34] active:scale-95 transition-all"
              >
                + Add
              </button>
            </div>

            {meals.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-[#0f281e]/5">
                {meals.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => navigate(`/diet/meal/${m.id}`)}
                    className="flex items-center justify-between gap-2.5 p-2 -mx-1 rounded-2xl hover:bg-[#f8f6f2] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#e6f5ee] overflow-hidden flex items-center justify-center flex-shrink-0">
                        {m.photo_url ? (
                          <img src={m.photo_url} alt={m.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[11px] font-semibold text-[#006948]">🍽</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[13px] font-semibold text-[#0f281e] block truncate">{m.name}</span>
                        <span className="text-[11px] text-[#4a6557] block truncate">
                          {Math.round(m.total_kcal || 0)} kcal
                          {m.consumed_at ? ` · ${format(new Date(m.consumed_at), "h:mm a")}` : ""}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${m.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveMeal(m.id);
                      }}
                      className="w-7 h-7 rounded-full text-[#7a9587] hover:text-[#be123c] hover:bg-[#faebeb] flex items-center justify-center flex-shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* History Pills */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/diet/history")}
              className="group p-2.5 rounded-[1.2rem] bg-white/75 backdrop-blur-sm flex items-center gap-2 text-left hover:bg-white transition-all shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-7 h-7 rounded-lg bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" strokeLinecap="round" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="text-[12px] font-semibold text-[#0f281e] block truncate">Diet history</span>
                <span className="text-[10px] text-[#4a6557] block truncate">Day-wise meals</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate("/diet/labels")}
              className="group p-2.5 rounded-[1.2rem] bg-white/75 backdrop-blur-sm flex items-center gap-2 text-left hover:bg-white transition-all shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-7 h-7 rounded-lg bg-[#e6f4ff] text-[#0369a1] flex items-center justify-center flex-shrink-0">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" strokeLinecap="round" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="text-[12px] font-semibold text-[#0f281e] block truncate">Label history</span>
                <span className="text-[10px] text-[#4a6557] block truncate">Decoded labels</span>
              </div>
            </button>
          </div>
        </section>
      </main>

      {/* Interactive Add Meal Flow Sheet */}
      {mealSheetOpen && (
        <div
          onClick={() => setMealSheetOpen(false)}
          className="fixed inset-0 z-50 bg-[#0f281e]/25 backdrop-blur-sm flex items-end justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md p-5 rounded-[1.75rem] bg-[#F8F6F2] shadow-xl flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-[20px] text-[#0f281e]">Log a meal</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setMealSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#3f594b]"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <p className="text-[12px] text-[#4a6557]">
              {meals.length === 0
                ? "No meals logged today. Snap a photo of your thali to start."
                : "Snap your next meal or scan a packaged food label."}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMealSheetOpen(false);
                  navigate("/diet/scan?mode=meal");
                }}
                className="py-3 px-4 rounded-2xl bg-[#006948] text-white text-[13px] font-semibold hover:bg-[#004d34] transition-colors"
              >
                Snap Thali
              </button>
              <button
                type="button"
                onClick={() => {
                  setMealSheetOpen(false);
                  navigate("/diet/scan?mode=label");
                }}
                className="py-3 px-4 rounded-2xl bg-white text-[#0f281e] text-[13px] font-semibold hover:bg-[#e6f5ee] transition-colors"
              >
                Scan Label
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fluid Floating Pill Dock Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-4 left-0 right-0 max-w-sm mx-auto z-40 px-5 pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="flex justify-around items-center h-14 rounded-full bg-white/80 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
          <button
            type="button"
            aria-label="Home"
            onClick={() => navigate("/dashboard")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/dashboard")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <path d="M3 10.5l9-7.5 9 7.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-4.5h-2v4.5A1.5 1.5 0 0 1 9.5 21h-5A1.5 1.5 0 0 1 3 19.5z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Scan"
            onClick={() => navigate("/scan")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/scan")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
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

          <button
            type="button"
            aria-label="Reports"
            onClick={() => navigate("/reports")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/reports")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <path d="M18 20V10" strokeLinecap="round" />
              <path d="M12 20V4" strokeLinecap="round" />
              <path d="M6 20v-6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Profile and settings"
            aria-current={isNavActive("/profile") ? "page" : undefined}
            onClick={() => navigate("/profile")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/profile")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <line strokeLinecap="round" x1="4" x2="20" y1="7" y2="7" />
              <circle cx="9" cy="7" r="2.2" />
              <line strokeLinecap="round" x1="4" x2="20" y1="17" y2="17" />
              <circle cx="15" cy="17" r="2.2" />
            </svg>
          </button>
        </div>
      </nav>
    </div>
  );
};