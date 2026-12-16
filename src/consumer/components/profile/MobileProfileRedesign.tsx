import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { SUPPORTED_LANGUAGES, useTranslation } from "@/contexts/TranslationContext";
import { getReportLanguage, setReportLanguage } from "@/lib/reportLanguage";
import { ProfilePhotoUpload } from "@/components/profile/ProfilePhotoUpload";
import { useToast } from "@/hooks/use-toast";

export type ProfileSectionId = "personal" | "skinhair" | "plans" | "security" | "support" | "legal";

type MoreCategory = "all" | "diet" | "journey" | "services" | "account";

interface MobileProfileRedesignProps {
  userId: string;
  displayName: string;
  email?: string;
  avatarUrl?: string | null;
  completeness: number;
  planLabel: string;
  onPhotoUpdate: () => void;
  onOpenSection: (section: ProfileSectionId) => void;
  onRequestLogout: () => void;
}

const FILTER_PILLS: Array<{ id: MoreCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "diet", label: "Diet & Nutrition" },
  { id: "journey", label: "Health Journey" },
  { id: "services", label: "Services" },
  { id: "account", label: "Account" },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const MobileProfileRedesign: React.FC<MobileProfileRedesignProps> = ({
  userId,
  displayName,
  email,
  avatarUrl,
  completeness,
  planLabel,
  onPhotoUpdate,
  onOpenSection,
  onRequestLogout,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { currentLanguage, changeLanguage } = useTranslation();

  const [reportLang, setReportLangState] = useState<string>(() => getReportLanguage());
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<MoreCategory>("all");
  const [showLangNote, setShowLangNote] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [profilePopoverOpen, setProfilePopoverOpen] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

  const languageOptions = useMemo(
    () => SUPPORTED_LANGUAGES.filter((l) => l.code === "en" || l.region === "indian"),
    []
  );

  const handleAppLanguageChange = (code: string) => {
    try {
      localStorage.setItem("mediknow_language_user", "1");
    } catch {
      // ignore storage errors
    }
    changeLanguage(code);
  };

  const handleReportLanguageChange = async (code: string) => {
    setReportLangState(code);
    await setReportLanguage(code);
    toast({ title: "Report language updated" });
  };

  const handleToggleNotifications = async () => {
    if (!notifEnabled && typeof Notification !== "undefined" && Notification.requestPermission) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setNotifEnabled(true);
        toast({ title: "Notifications enabled" });
        return;
      }
    }
    setNotifEnabled((prev) => !prev);
  };

  const isNavActive = (path: string) =>
    path === "/dashboard"
      ? location.pathname === "/dashboard" || location.pathname === "/"
      : location.pathname.startsWith(path);

  const clampedCompleteness = Math.max(0, Math.min(100, Math.round(completeness)));
  const initials = getInitials(displayName);
  const firstName = displayName.trim().split(/\s+/)[0] || "Account";

  const showCategory = (cat: Exclude<MoreCategory, "all">) =>
    activeFilter === "all" || activeFilter === cat;

  return (
    <div
      className="min-h-screen w-full font-sans text-[#152920] antialiased select-none"
      style={{
        background:
          "radial-gradient(circle at 12% 10%, rgb(232, 244, 236) 0%, transparent 45%), radial-gradient(circle at 90% 40%, rgb(245, 236, 224) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgb(229, 240, 238) 0%, transparent 50%), rgb(248, 246, 242)",
      }}
      onClick={() => profilePopoverOpen && setProfilePopoverOpen(false)}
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
              onClick={() => setProfilePopoverOpen((v) => !v)}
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

          {profilePopoverOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-14 right-5 w-64 p-4 rounded-[1.5rem] bg-white/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.08)] z-50 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#0f281e]">
                  {firstName} • {planLabel} Plan
                </span>
                <button
                  type="button"
                  onClick={() => setProfilePopoverOpen(false)}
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
                  onClick={handleToggleNotifications}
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
                  setProfilePopoverOpen(false);
                  navigate("/subscription");
                }}
                className="p-3 rounded-2xl bg-[#fdf2f4] flex items-center justify-between gap-2 text-left hover:bg-[#fce7eb] transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-[12px] font-semibold text-[#9f1239] block">{planLabel} Plan</span>
                  <span className="text-[11px] text-[#be123c] block truncate">Unlock unlimited AI</span>
                </div>
                <span className="text-[11px] font-semibold text-[#e11d48] flex-shrink-0">Upgrade →</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content: Minimalist Profile */}
      <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-3.5">
        {/* Identity Hero Card */}
        <section className="p-3.5 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Add or change photo"
                onClick={() => setPhotoModalOpen(true)}
                className="relative w-11 h-11 rounded-full bg-[#0f281e] text-white font-semibold text-[14px] flex items-center justify-center flex-shrink-0 hover:bg-[#006948] transition-colors overflow-visible"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  <span>{initials}</span>
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-white text-[#006948] shadow-sm flex items-center justify-center">
                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                </span>
              </button>
              <div className="min-w-0">
                <h1 className="text-[17px] font-bold tracking-tight text-[#0f281e] truncate">{displayName}</h1>
                {email && <p className="text-[11px] text-[#4a6557] truncate">{email}</p>}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPhotoModalOpen(true)}
              className="px-3 py-1.5 rounded-full bg-[#006948] text-white text-[11px] font-semibold hover:bg-[#004d34] active:scale-95 transition-transform flex-shrink-0"
            >
              {avatarUrl ? "Edit photo" : "Add photo"}
            </button>
          </div>

          {/* Compact Completion Bar */}
          <button
            type="button"
            onClick={() => onOpenSection("personal")}
            className="flex items-center gap-3 pt-0.5 w-full text-left"
          >
            <span className="text-[11px] font-medium text-[#3f594b] tabular-nums flex-shrink-0">
              Profile {clampedCompleteness}%
            </span>
            <div className="flex-1 h-1.5 bg-[#e6ebe8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#006948] rounded-full transition-all duration-500"
                style={{ width: `${clampedCompleteness}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-[#006948] flex-shrink-0">
              {clampedCompleteness >= 100 ? "Edit" : "Complete"}
            </span>
          </button>
        </section>

        {/* More Options Dropdown */}
        <section className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className="w-full px-3.5 py-2.5 rounded-[1.35rem] bg-white/80 backdrop-blur-md flex items-center justify-between hover:bg-white transition-all shadow-[0_4px_16px_rgba(0,0,0,0.03)] active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
              </span>
              <div className="text-left">
                <span className="text-[13px] font-semibold text-[#0f281e] block">More Options</span>
                <span className="text-[11px] text-[#4a6557] block">Diet, journey, services &amp; account</span>
              </div>
            </div>
            <svg
              className={`w-4 h-4 text-[#3f594b] transition-transform duration-200 ${moreOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {moreOpen && (
            <div className="p-3 rounded-[1.4rem] bg-white/90 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.05)]">
              <div className="flex flex-col gap-3">
                {/* Category Filter Strip */}
                <div
                  className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-0.5"
                  role="tablist"
                  aria-label="Filter more options"
                >
                  {FILTER_PILLS.map((pill) => {
                    const active = activeFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setActiveFilter(pill.id)}
                        className={`px-3 py-1 rounded-full text-[11px] transition-colors flex-shrink-0 ${
                          active
                            ? "font-semibold bg-[#00563b] text-white shadow-sm"
                            : "font-medium bg-[#f8f6f2] text-[#3f594b] hover:bg-[#e6f5ee]"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>

                {/* 1. DIET & NUTRITION */}
                {showCategory("diet") && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                      Diet &amp; Nutrition
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate("/diet")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M12 20.5c4.5 0 7.5-3.3 7.5-7.8 0-3.2-2-5.4-4.6-5.4-1.3 0-2.2.6-2.9 1.2-.7-.6-1.6-1.2-2.9-1.2-2.6 0-4.6 2.2-4.6 5.4 0 4.5 3 7.8 7.5 7.8z" strokeLinejoin="round" />
                            <path d="M12 7.5c0-2 1.2-3.5 3-4" strokeLinecap="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Diet Home</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Daily nutrition</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/lifestyle")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e6f4ff] text-[#0369a1] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M3 12h4l2.5-6 4 12 2.5-6h5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Lifestyle Tracker</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Habits &amp; sleep</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/diet/scan?mode=meal")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#fef3c7] text-[#925400] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M7 3v7a3 3 0 0 0 6 0V3M10 10v11M17 3v18" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Scan Meal</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Plate analysis</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/diet/scan?mode=label")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e8ecea] text-[#0f281e] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" strokeLinecap="round" />
                            <line x1="8" y1="12" x2="16" y2="12" strokeLinecap="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Scan Label</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Ingredients check</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/diet/insights")}
                        className="group col-span-2 p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center justify-between text-left active:scale-[0.99] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                              <path d="M4 17l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M16 8h4v4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Diet Insights</span>
                            <span className="text-[10px] text-[#4a6557] block truncate">Macro &amp; trigger trends</span>
                          </div>
                        </div>
                        <svg className="w-3.5 h-3.5 text-[#4a6557] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                          <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. HEALTH JOURNEY */}
                {showCategory("journey") && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                      Health Journey
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate("/my-journey")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#faebeb] text-[#be123c] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M12 20.5s-7-4.5-8.5-8.7C2.4 8.7 4.7 5.5 8 5.5c1.8 0 3.2 1 4 2.2.8-1.2 2.2-2.2 4-2.2 3.3 0 5.6 3.2 4.5 6.3-1.5 4.2-8.5 8.7-8.5 8.7z" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">My Journey</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Milestones</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/doctor-visits")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e6f4ff] text-[#0369a1] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M5 4v6a5 5 0 0 0 10 0V4" strokeLinecap="round" />
                            <path d="M10 15v2a4 4 0 0 0 8 0v-3" strokeLinecap="round" />
                            <circle cx="18" cy="12" r="2" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Doctor Visits</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Consult notes</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/prescriptions")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <rect x="6" y="3" width="12" height="18" rx="6" transform="rotate(45 12 12)" />
                            <line x1="8.5" y1="8.5" x2="15.5" y2="15.5" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Prescriptions</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Active meds</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/my-documents")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e8ecea] text-[#0f281e] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Documents</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Labs &amp; records</span>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. SERVICES */}
                {showCategory("services") && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                      Services
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate("/book-appointment")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <rect x="3" y="5" width="18" height="16" rx="2.5" />
                            <path d="M16 3v4M8 3v4M3 10h18" strokeLinecap="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Book Visit</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Appointments</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/wallet")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#faebeb] text-[#be123c] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <rect x="2" y="5" width="20" height="14" rx="2.5" />
                            <path d="M16 12h4" strokeLinecap="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Wallet</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Payment &amp; balance</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/loyalty")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#fef3c7] text-[#925400] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <rect x="3" y="8" width="18" height="4" rx="1" />
                            <path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
                            <path d="M12 8c-1.5-2.5-4.5-2.5-4.5-.5S10 8 12 8zm0 0c1.5-2.5 4.5-2.5 4.5-.5S14 8 12 8z" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Loyalty Points</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Care rewards</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/messages")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e6f4ff] text-[#0369a1] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Messages</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Care inbox</span>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* 4. ACCOUNT */}
                {showCategory("account") && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                      Account
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate("/notifications")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#fef3c7] text-[#925400] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Notifications</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Alerts &amp; reminders</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenSection("personal")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e8ecea] text-[#0f281e] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Account</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Profile &amp; privacy</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/subscription")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Subscription</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Membership plan</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenSection("support")}
                        className="group p-2.5 rounded-[1.15rem] bg-[#f8f6f2] flex items-center gap-2 text-left active:scale-[0.98] transition-all hover:bg-[#eef7f2] overflow-hidden"
                      >
                        <span className="w-7 h-7 rounded-xl bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center flex-shrink-0">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2.2-2.4 3.7" strokeLinecap="round" />
                            <circle cx="12" cy="17.2" r="0.6" fill="currentColor" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[12px] text-[#0f281e] block truncate">Support</span>
                          <span className="text-[10px] text-[#4a6557] block truncate">Help &amp; FAQ</span>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Account & Diagnostics Grid */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">Account</span>
            <span className="text-[11px] font-medium text-[#4a6557]">Tap to manage</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenSection("personal")}
              className="group p-3 rounded-[1.35rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-8 h-8 rounded-xl bg-[#f1f3f2] text-[#0f281e] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Personal Info</span>
                <span className="text-[11px] text-[#4a6557] block truncate">Manage account</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenSection("skinhair")}
              className="group p-3 rounded-[1.35rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-8 h-8 rounded-xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeDasharray="1 2" strokeLinecap="round" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Skin &amp; Hair</span>
                <span className="text-[11px] text-[#4a6557] block truncate">Diagnostics</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenSection("plans")}
              className="group p-3 rounded-[1.35rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-8 h-8 rounded-xl bg-[#faebeb] text-[#be123c] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Billing</span>
                <span className="text-[11px] text-[#4a6557] block truncate">Wallet &amp; invoices</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate("/subscription")}
              className="group p-3 rounded-[1.35rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-8 h-8 rounded-xl bg-[#fef3c7] text-[#925400] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Subscription</span>
                <span className="text-[11px] text-[#4a6557] block truncate">{planLabel} plan</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenSection("security")}
              className="group p-3 rounded-[1.35rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-8 h-8 rounded-xl bg-[#e6f4ff] text-[#0369a1] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Security</span>
                <span className="text-[11px] text-[#4a6557] block truncate">Protection</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenSection("support")}
              className="group p-3 rounded-[1.35rem] bg-white/75 backdrop-blur-sm flex items-center gap-2.5 text-left active:scale-[0.98] transition-all hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
            >
              <span className="w-8 h-8 rounded-xl bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="3" />
                  <path d="M5.6 5.6l4.2 4.2M14.2 14.2l4.2 4.2M18.4 5.6l-4.2 4.2M9.8 14.2l-4.2 4.2" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-[#0f281e] block truncate">Support</span>
                <span className="text-[11px] text-[#4a6557] block truncate">Help center</span>
              </div>
            </button>
          </div>

          {/* Legal Compact Strip */}
          <button
            type="button"
            onClick={() => onOpenSection("legal")}
            className="group w-full px-3.5 py-2.5 rounded-[1.2rem] bg-white/70 backdrop-blur-sm flex items-center justify-between hover:bg-white/95 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)]"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[#f1f3f2] text-[#3f594b] flex items-center justify-center">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </span>
              <span className="text-[13px] font-semibold text-[#0f281e]">Legal &amp; Policies</span>
            </div>
            <svg className="w-4 h-4 text-[#4a6557] group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </section>

        {/* Preferences & Notifications */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">Preferences</span>
            <button
              type="button"
              onClick={() => setShowLangNote((v) => !v)}
              className="text-[11px] font-medium text-[#006948] hover:underline"
            >
              Language note
            </button>
          </div>

          {showLangNote && (
            <div className="p-3 rounded-2xl bg-[#e6f5ee] text-[11px] text-[#0f281e] leading-relaxed">
              When another language is chosen, reports appear in English first, then in your chosen language. Ingredient and medicine names stay in English.
            </div>
          )}

          <div className="p-3 rounded-[1.4rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#0f281e]">App language</span>
              <select
                aria-label="App language"
                value={currentLanguage.code}
                onChange={(e) => handleAppLanguageChange(e.target.value)}
                className="bg-[#f8f6f2] border-none rounded-xl text-[12px] font-medium text-[#0f281e] py-1.5 pl-3 pr-7 focus:ring-0 max-w-[160px]"
              >
                {languageOptions.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName || lang.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-px bg-[#0f281e]/5" />

            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#0f281e]">Report language</span>
              <select
                aria-label="Report language"
                value={reportLang}
                onChange={(e) => handleReportLanguageChange(e.target.value)}
                className="bg-[#f8f6f2] border-none rounded-xl text-[12px] font-medium text-[#0f281e] py-1.5 pl-3 pr-7 focus:ring-0 max-w-[160px]"
              >
                {languageOptions.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName || lang.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-px bg-[#0f281e]/5" />

            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <span className="text-[13px] font-medium text-[#0f281e] block">App notifications</span>
                <span className="text-[11px] text-[#4a6557] block">Reminders &amp; report alerts</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifEnabled}
                aria-label="Toggle app notifications"
                onClick={handleToggleNotifications}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 flex items-center ${
                  notifEnabled ? "bg-[#006948]" : "bg-[#e2e7e4]"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                    notifEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Subtle Log Out */}
          <button
            type="button"
            onClick={onRequestLogout}
            className="w-full py-2.5 rounded-[1.2rem] bg-[#faebeb]/80 hover:bg-[#faebeb] text-[#be123c] text-[13px] font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Log out</span>
          </button>
        </section>
      </main>

      {/* Fluid Floating Pill Dock Navigation (Profile Active) */}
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

      {/* Frosted Photo Upload Modal */}
      {photoModalOpen && (
        <div
          onClick={() => setPhotoModalOpen(false)}
          className="fixed inset-0 z-50 bg-[#0f281e]/20 backdrop-blur-sm flex items-end justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[1.75rem] bg-white/95 backdrop-blur-xl p-5 shadow-[0_16px_40px_rgba(0,0,0,0.12)] flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-[#0f281e]">Profile Photo</h2>
              <button
                type="button"
                onClick={() => setPhotoModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#f8f6f2] text-[#4a6557] hover:text-[#0f281e] text-xs font-semibold flex items-center justify-center"
              >
                ✕
              </button>
            </div>
            <div className="flex justify-center py-2">
              <ProfilePhotoUpload
                userId={userId}
                currentPhotoUrl={avatarUrl || undefined}
                userName={displayName}
                onPhotoUploaded={() => {
                  onPhotoUpdate();
                  setPhotoModalOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};