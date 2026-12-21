import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";

export interface MobileOptimizeResult {
  weight_loss?: {
    current_pattern?: string;
    projection_kg_per_month?: number | string;
    verdict?: "on_track" | "slow_progress" | "stalled" | "gaining" | string;
    deficit_needed_kcal?: number | string;
    actions?: string[];
  };
  minimise?: Array<{
    item?: string;
    why?: string;
    swap?: string;
  }>;
  skin_diet_correlation?: {
    summary?: string;
    drivers?: Array<{
      nutrient?: string;
      impact?: string;
      evidence?: string;
    }>;
    boosters?: string[];
  };
}

export interface MobileOptimizeStats {
  days?: number;
  avg_per_day?: {
    kcal?: number;
    protein_g?: number;
    fiber_g?: number;
    sugar_g?: number;
    sodium_mg?: number;
  };
}

interface MobileOptimizeDietRedesignProps {
  loading: boolean;
  result: MobileOptimizeResult | null;
  stats: MobileOptimizeStats | null;
  emptyMsg: string | null;
  onRun: () => void;
}

const VERDICT_STYLES: Record<string, { label: string; badge: string }> = {
  on_track: { label: "On track", badge: "bg-[#e6f5ee] text-[#006948]" },
  slow_progress: { label: "Slow progress", badge: "bg-[#fef3c7] text-[#925400]" },
  stalled: { label: "Stalled", badge: "bg-[#fef3c7] text-[#925400]" },
  gaining: { label: "Gaining", badge: "bg-[#faebeb] text-[#be123c]" },
};

export const MobileOptimizeDietRedesign: React.FC<MobileOptimizeDietRedesignProps> = ({
  loading,
  result,
  stats,
  emptyMsg,
  onRun,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [showInfo, setShowInfo] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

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

  const verdictInfo = result?.weight_loss?.verdict
    ? VERDICT_STYLES[result.weight_loss.verdict] || {
        label: result.weight_loss.verdict,
        badge: "bg-[#e6f5ee] text-[#006948]",
      }
    : null;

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

      <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-5">
        {/* Editorial Title Row */}
        <section className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Back to Diet"
              onClick={() => navigate("/diet")}
              className="w-8 h-8 rounded-full bg-white/80 flex items-center justify-center text-[#0f281e] hover:bg-white transition-colors shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h1 className="font-serif text-[26px] leading-tight tracking-tight text-[#0f281e]">Optimise AI</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="px-3 py-1 rounded-full bg-white/75 text-[11px] font-medium text-[#3f594b] hover:bg-white transition-colors"
          >
            What&apos;s included
          </button>
        </section>

        {/* Progressive Disclosure Details */}
        {showInfo && (
          <div className="p-3.5 rounded-2xl bg-[#e6f5ee] text-[12px] text-[#0f281e] leading-relaxed">
            AI projects your weight trajectory, suggests what to minimise, and links patterns to your recent skin and hair scans.
          </div>
        )}

        {/* Empty Data State */}
        {emptyMsg && !result ? (
          <section className="p-6 rounded-[1.75rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#fef3c7] text-[#925400] flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <p className="text-[13px] text-[#0f281e] leading-relaxed">{emptyMsg}</p>
            <button
              type="button"
              onClick={() => navigate("/diet/scan?mode=meal")}
              className="w-full py-3 px-5 rounded-full bg-[#006948] text-white text-[13px] font-semibold hover:bg-[#004d34] active:scale-[0.99] transition-all shadow-sm"
            >
              Scan a meal
            </button>
          </section>
        ) : !result ? (
          /* Minimalist AI Launch Card */
          <section className="p-6 rounded-[1.75rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#faebeb] text-[#be123c] flex items-center justify-center">
              {loading ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : (
                <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M15 4l5 5L8 21l-5-5L15 4z" strokeLinejoin="round" />
                  <path d="M12 7l5 5" strokeLinecap="round" />
                </svg>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="text-[16px] font-semibold text-[#0f281e]">
                {loading ? "Analysing last 30 days..." : "Analyse last 30 days"}
              </h2>
              <p className="text-[12px] text-[#4a6557]">Weight, diet &amp; scan patterns</p>
            </div>

            <div className="flex flex-wrap justify-center gap-1.5">
              <span className="px-2.5 py-1 rounded-full bg-[#F8F6F2] text-[11px] font-medium text-[#3f594b]">Forecast</span>
              <span className="px-2.5 py-1 rounded-full bg-[#F8F6F2] text-[11px] font-medium text-[#3f594b]">What to cut</span>
              <span className="px-2.5 py-1 rounded-full bg-[#F8F6F2] text-[11px] font-medium text-[#3f594b]">Skin × Hair</span>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={onRun}
              className="w-full py-3 px-5 rounded-full bg-[#006948] text-white text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-[#004d34] active:scale-[0.99] transition-all shadow-sm disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z" strokeLinejoin="round" />
                </svg>
              )}
              <span>{loading ? "Running analysis..." : "Run AI analysis"}</span>
            </button>
          </section>
        ) : (
          /* AI Analysis Result Cards */
          <div className="flex flex-col gap-4">
            {/* Daily Averages */}
            {stats?.avg_per_day && (
              <section className="p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">
                    {stats.days ? `${stats.days}-Day Daily Average` : "Daily Average"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-2xl bg-[#F8F6F2]">
                    <span className="text-[10px] text-[#4a6557] block">Calories</span>
                    <span className="text-[14px] font-bold text-[#0f281e] tabular-nums">
                      {Math.round(stats.avg_per_day.kcal || 0)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[#F8F6F2]">
                    <span className="text-[10px] text-[#4a6557] block">Protein</span>
                    <span className="text-[14px] font-bold text-[#0f281e] tabular-nums">
                      {Math.round(stats.avg_per_day.protein_g || 0)}g
                    </span>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[#F8F6F2]">
                    <span className="text-[10px] text-[#4a6557] block">Sugar</span>
                    <span className="text-[14px] font-bold text-[#0f281e] tabular-nums">
                      {Math.round(stats.avg_per_day.sugar_g || 0)}g
                    </span>
                  </div>
                </div>
              </section>
            )}

            {/* Weight Forecast */}
            {result.weight_loss && (
              <section className="p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">
                    Weight Forecast
                  </span>
                  {verdictInfo && (
                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${verdictInfo.badge}`}>
                      {verdictInfo.label}
                    </span>
                  )}
                </div>
                {result.weight_loss.projection_kg_per_month !== undefined && (
                  <p className="text-[20px] font-bold text-[#0f281e] tabular-nums">
                    {result.weight_loss.projection_kg_per_month} kg / month
                  </p>
                )}
                {result.weight_loss.current_pattern && (
                  <p className="text-[12px] text-[#3f594b] leading-relaxed">
                    {result.weight_loss.current_pattern}
                  </p>
                )}
                {Array.isArray(result.weight_loss.actions) && result.weight_loss.actions.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-[#0f281e]/5">
                    {result.weight_loss.actions.map((act, i) => (
                      <p key={i} className="text-[12px] text-[#0f281e] leading-snug">
                        • {act}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* What to Minimise */}
            {Array.isArray(result.minimise) && result.minimise.length > 0 && (
              <section className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                  What to Minimise
                </span>
                <div className="flex flex-col gap-2">
                  {result.minimise.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-[1.35rem] bg-white/80 backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex flex-col gap-1"
                    >
                      <span className="text-[13px] font-semibold text-[#0f281e]">{m.item}</span>
                      {m.why && <span className="text-[11px] text-[#4a6557] leading-snug">{m.why}</span>}
                      {m.swap && (
                        <span className="text-[11px] font-semibold text-[#006948] mt-0.5">
                          Swap: {m.swap}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Skin x Diet Correlation */}
            {result.skin_diet_correlation && (
              <section className="p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-2.5">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#0369a1]">
                  Skin × Diet Correlation
                </span>
                {result.skin_diet_correlation.summary && (
                  <p className="text-[12px] text-[#0f281e] leading-relaxed">
                    {result.skin_diet_correlation.summary}
                  </p>
                )}
                {Array.isArray(result.skin_diet_correlation.drivers) &&
                  result.skin_diet_correlation.drivers.map((d, idx) => (
                    <div key={idx} className="p-2.5 rounded-2xl bg-[#F8F6F2] flex flex-col gap-0.5">
                      <span className="text-[12px] font-semibold text-[#0f281e]">
                        {d.nutrient} {d.impact ? `· ${d.impact}` : ""}
                      </span>
                      {d.evidence && <span className="text-[11px] text-[#4a6557]">{d.evidence}</span>}
                    </div>
                  ))}
                {Array.isArray(result.skin_diet_correlation.boosters) &&
                  result.skin_diet_correlation.boosters.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {result.skin_diet_correlation.boosters.map((b, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-full bg-[#e6f5ee] text-[#006948] text-[11px] font-medium"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
              </section>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={onRun}
              className="w-full py-3 px-5 rounded-full bg-white/85 text-[#006948] text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-white active:scale-[0.99] transition-all shadow-sm"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? "Re-running..." : "Re-run analysis"}</span>
            </button>
          </div>
        )}
      </main>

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