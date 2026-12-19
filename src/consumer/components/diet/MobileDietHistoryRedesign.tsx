import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { format, isToday, isYesterday } from "date-fns";
import { Heart } from "lucide-react";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";

export interface DietHistoryGroup {
  date: Date;
  totalKcal: number;
  meals: Array<{
    id: string;
    name: string;
    photo_url?: string | null;
    consumed_at: string;
    total_kcal?: number | null;
    cuisine?: string | null;
    source?: string | null;
    is_favorite?: boolean | null;
    total_protein_g?: number | null;
    total_carbs_g?: number | null;
    total_fat_g?: number | null;
  }>;
}

interface MobileDietHistoryRedesignProps {
  grouped: DietHistoryGroup[];
  loading: boolean;
}

function dayLabel(d: Date): string {
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEE, d MMM yyyy");
}

export const MobileDietHistoryRedesign: React.FC<MobileDietHistoryRedesignProps> = ({
  grouped,
  loading,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [profileOpen, setProfileOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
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
            <h1 className="font-serif text-[26px] leading-tight tracking-tight text-[#0f281e]">Diet History</h1>
          </div>
          <button
            type="button"
            onClick={() => navigate("/diet/scan?mode=meal")}
            className="px-3.5 py-1.5 rounded-full bg-[#006948] text-white text-[12px] font-semibold hover:bg-[#004d34] active:scale-95 transition-all"
          >
            + New
          </button>
        </section>

        {/* Loading / Empty / Grouped Meals */}
        {loading ? (
          <section className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[74px] rounded-[1.5rem] bg-white/60 backdrop-blur-md animate-pulse" />
            ))}
          </section>
        ) : grouped.length === 0 ? (
          <section className="p-8 rounded-[1.75rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                <path d="M7 3v7a3 3 0 0 0 6 0V3M10 10v11M17 3v18" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h2 className="text-[15px] font-semibold text-[#0f281e]">No meals logged yet</h2>
            <p className="text-[12px] text-[#4a6557]">Snap a thali or scan a packet</p>
          </section>
        ) : (
          <div className="flex flex-col gap-5">
            {grouped.map((g) => (
              <section key={g.date.toISOString()} className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">
                    {dayLabel(g.date)}
                  </span>
                  <span className="text-[11px] font-semibold text-[#006948] tabular-nums">
                    {Math.round(g.totalKcal).toLocaleString()} kcal
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {g.meals.map((m) => {
                    const showPhoto = Boolean(m.photo_url) && !brokenImages[m.id];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => navigate(`/diet/meal/${m.id}`)}
                        className="group w-full p-3.5 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] hover:bg-white/95 active:scale-[0.99] transition-all flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-[#e6f5ee] text-[#006948] overflow-hidden flex items-center justify-center flex-shrink-0">
                            {showPhoto ? (
                              <img
                                src={m.photo_url!}
                                alt={m.name}
                                loading="lazy"
                                onError={() => setBrokenImages((prev) => ({ ...prev, [m.id]: true }))}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                <path d="M7 3v7a3 3 0 0 0 6 0V3M10 10v11M17 3v18" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[14px] font-semibold text-[#0f281e] truncate">{m.name}</span>
                              {m.is_favorite && <Heart className="w-3.5 h-3.5 text-[#f43f5e] fill-[#f43f5e] flex-shrink-0" />}
                            </div>
                            <span className="text-[11px] text-[#4a6557] block truncate mt-0.5">
                              {format(new Date(m.consumed_at), "h:mm a")}
                              {m.total_protein_g != null && ` · P ${Math.round(m.total_protein_g)}g`}
                              {m.total_carbs_g != null && ` · C ${Math.round(m.total_carbs_g)}g`}
                              {m.total_fat_g != null && ` · F ${Math.round(m.total_fat_g)}g`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-[13px] font-bold text-[#0f281e] tabular-nums">
                            {Math.round(m.total_kcal || 0)}
                            <span className="text-[10px] font-medium text-[#4a6557] ml-0.5">kcal</span>
                          </span>
                          <svg className="w-4 h-4 text-[#4a6557]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                            <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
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