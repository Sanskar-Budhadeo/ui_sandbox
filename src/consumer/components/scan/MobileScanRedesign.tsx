import React, { useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { ProductCategory } from "@/components/reports/types";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";

interface MobileScanRedesignProps {
  firstName?: string;
  onSelectCategory: (
    category: ProductCategory,
    source?: "camera" | "gallery"
  ) => void;
}

interface ScanOption {
  id: string;
  label: string;
  sheetName: string;
  subtitle: string;
  tip: string;
  iconBg: string;
  iconColor: string;
  category?: ProductCategory;
  route?: string;
  icon: React.ReactNode;
}

const PERSONAL_OPTIONS: ScanOption[] = [
  {
    id: "skin",
    label: "Face & Skin",
    sheetName: "Face & Skin",
    subtitle: "Acne, spots & barrier",
    tip: "Natural light • Front-facing • Clear skin",
    iconBg: "bg-[#e6f5ee]",
    iconColor: "text-[#006948]",
    category: "skin",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
        <path
          d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"
          strokeDasharray="1 2"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    id: "hair",
    label: "Hair Scan",
    sheetName: "Hair & Scalp",
    subtitle: "Thinning & density",
    tip: "Good lighting • Part hair gently • Top angle",
    iconBg: "bg-[#fef3c7]",
    iconColor: "text-[#925400]",
    category: "hair",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
        <path d="M9 3c1 4 4 6 4 10a4 4 0 0 1-8 0c0-3 2-5 4-10z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 5c1 3 3 5 3 8a3 3 0 0 1-6 0" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const MEAL_AND_LABEL_OPTIONS: ScanOption[] = [
  {
    id: "meal",
    label: "Meal",
    sheetName: "Meal",
    subtitle: "Calories & nutrition",
    tip: "Top-down angle • Full plate in frame • Good lighting",
    iconBg: "bg-[#eaf7ee]",
    iconColor: "text-[#006948]",
    route: "/diet/scan?mode=meal",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
        <path d="M12 3a9 9 0 0 0-9 9c0 4.97 4.03 9 9 9s9-4.03 9-9" strokeLinecap="round" />
        <path
          d="M12 7c-2 0-3.5 1.5-3.5 3.5 0 2.5 3.5 5.5 3.5 5.5s3.5-3 3.5-5.5C15.5 8.5 14 7 12 7z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "food-label",
    label: "Food Labels",
    sheetName: "Food Label",
    subtitle: "Packaged food check",
    tip: "Flat label • Sharp focus on numbers • Good lighting",
    iconBg: "bg-[#e6f4ff]",
    iconColor: "text-[#0369a1]",
    route: "/diet/scan?mode=label",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
        <path
          d="M4 7V5a2 2 0 0 1 2-2h2M16 3h2a2 2 0 0 1 2 2v2M20 17v2a2 2 0 0 1-2 2h-2M8 21H6a2 2 0 0 1-2-2v-2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M8 8h8v8H8z" strokeLinecap="round" strokeLinejoin="round" />
        <line strokeLinecap="round" x1="8" x2="16" y1="12" y2="12" />
      </svg>
    ),
  },
  {
    id: "cosmetic",
    label: "Cosmetics Labels",
    sheetName: "Cosmetics Label",
    subtitle: "Is it right for me?",
    tip: "Back ingredient list • Flat surface • Good lighting",
    iconBg: "bg-[#e7f4fb]",
    iconColor: "text-[#0369a1]",
    category: "cosmetic",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
        <path
          d="M19 11l-3-3m1.5-1.5a2.12 2.12 0 1 0-3-3L11 7l6 6 3.5-3.5z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 7L5 13a4.24 4.24 0 0 0 0 6l0 0a4.24 4.24 0 0 0 6 0l6-6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "medicine",
    label: "Medicine Labels",
    sheetName: "Medicine Label",
    subtitle: "Pills & Rx safety",
    tip: "Clear dosage text • Avoid glare • Good lighting",
    iconBg: "bg-[#faebeb]",
    iconColor: "text-[#be123c]",
    category: "medicine",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
        <path
          d="M10.5 5.5l8 8a4.95 4.95 0 1 1-7 7l-8-8a4.95 4.95 0 1 1 7-7z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M7 12l5 5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export const MobileScanRedesign: React.FC<MobileScanRedesignProps> = ({
  firstName = "Account",
  onSelectCategory,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [activeOption, setActiveOption] = useState<ScanOption | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

  // Hidden picker ref — opened synchronously from the Gallery button so the
  // browser keeps the user-gesture context and shows the OS file picker.
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const pendingOptionRef = useRef<ScanOption | null>(null);

  const handleLaunchCapture = (source: "camera" | "gallery") => {
    const chosen = activeOption;
    if (!chosen) return;

    if (source === "gallery") {
      // Must click the input synchronously to preserve the user gesture.
      pendingOptionRef.current = chosen;
      setActiveOption(null);
      galleryInputRef.current?.click();
      return;
    }

    setActiveOption(null);
    if (chosen.route) {
      navigate(`${chosen.route}&source=camera`);
    } else if (chosen.category) {
      onSelectCategory(chosen.category);
    }
  };

  const handleGalleryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const chosen = pendingOptionRef.current;
    pendingOptionRef.current = null;
    if (!file || !chosen) return;

    if (chosen.route) {
      navigate(chosen.route, { state: { preselectedFile: file } });
      return;
    }

    if (chosen.category) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        if (!dataUrl) return;
        navigate(`/scan?category=${chosen.category}`, {
          replace: true,
          state: { preselectedDataUrl: dataUrl },
        });
      };
      reader.readAsDataURL(file);
    }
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

  const isNavActive = (path: string) =>
    path === "/dashboard"
      ? location.pathname === "/dashboard" || location.pathname === "/"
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
      {/* Hidden gallery picker — opened synchronously by handleLaunchCapture("gallery") */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleGalleryFileChange}
      />

      {/* Frosted Header (Shell Parity with Dashboard) */}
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
                <span className="text-[12px] font-semibold text-[#0f281e]">{firstName} • Free Plan</span>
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

      {/* Main Content: Consolidated Scans Page */}
      <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-5">
        {/* Editorial Header */}
        <section className="flex flex-col gap-1.5 px-1">
          <span className="text-[11px] font-semibold tracking-widest uppercase text-[#3f594b]">
            Scan Studio
          </span>
          <h1 className="text-[28px] font-bold tracking-tight text-[#0f281e] leading-none">What to scan</h1>
          <p className="font-serif text-[16px] leading-snug text-[#2c473a] mt-1">
            Choose a lens for <span className="italic text-[#006948] font-medium">instant AI analysis</span>.
          </p>
        </section>

        {/* Group 1: Body & Wellness (Face/Skin & Hair) */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">Personal</span>
            <span className="text-[11px] font-medium text-[#4a6557]">Skin &amp; Hair</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {PERSONAL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveOption(opt)}
                className="group p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md flex flex-col justify-between text-left active:scale-[0.98] transition-all duration-300 hover:bg-white/95 shadow-[0_6px_24px_rgba(0,0,0,0.03)] overflow-hidden"
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`w-10 h-10 rounded-2xl ${opt.iconBg} ${opt.iconColor} flex items-center justify-center transition-transform duration-300 group-hover:scale-105`}
                  >
                    {opt.icon}
                  </span>
                  <svg
                    className="w-4 h-4 text-[#4a6557] opacity-0 group-hover:opacity-100 transition-opacity"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className="mt-4 min-w-0">
                  <span className="font-semibold text-[14px] text-[#0f281e] block truncate transition-transform duration-300 group-hover:-translate-y-0.5">
                    {opt.label}
                  </span>
                  <span className="text-[11px] text-[#4a6557] block truncate mt-0.5">{opt.subtitle}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Group 2: Meals & Product Labels */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">
              Meals &amp; Labels
            </span>
            <span className="text-[11px] font-medium text-[#4a6557]">Tap to capture</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {MEAL_AND_LABEL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveOption(opt)}
                className="group p-4 rounded-[1.5rem] bg-white/75 backdrop-blur-sm flex flex-col justify-between text-left active:scale-[0.98] transition-all duration-300 hover:bg-white/95 shadow-[0_4px_16px_rgba(0,0,0,0.02)] overflow-hidden"
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`w-10 h-10 rounded-2xl ${opt.iconBg} ${opt.iconColor} flex items-center justify-center transition-transform duration-300 group-hover:scale-105`}
                  >
                    {opt.icon}
                  </span>
                  <svg
                    className="w-4 h-4 text-[#4a6557] opacity-0 group-hover:opacity-100 transition-opacity"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className="mt-4 min-w-0">
                  <span className="font-semibold text-[14px] text-[#0f281e] block truncate transition-transform duration-300 group-hover:-translate-y-0.5">
                    {opt.label}
                  </span>
                  <span className="text-[11px] text-[#4a6557] block truncate mt-0.5">{opt.subtitle}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Fluid Floating Pill Dock Navigation (Scan Active) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-4 left-0 right-0 max-w-sm mx-auto z-40 px-5 pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="flex justify-around items-center h-14 rounded-full bg-white/80 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
          {/* Home */}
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
            aria-current={isNavActive("/scan") ? "page" : undefined}
            onClick={() => navigate("/scan")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/scan")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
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
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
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
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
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

      {/* Progressive-Disclosure Capture Sheet */}
      {activeOption && (
        <div
          onClick={() => setActiveOption(null)}
          className="fixed inset-0 z-50 bg-[#0f281e]/20 backdrop-blur-sm flex items-end justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[1.75rem] bg-white/95 backdrop-blur-xl p-5 shadow-[0_16px_40px_rgba(0,0,0,0.12)] flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className={`w-8 h-8 rounded-xl ${activeOption.iconBg} ${activeOption.iconColor} flex items-center justify-center`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                    <path
                      d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </span>
                <h2 className="text-[16px] font-bold text-[#0f281e]">Scan {activeOption.sheetName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveOption(null)}
                className="w-7 h-7 rounded-full bg-[#f8f6f2] text-[#4a6557] hover:text-[#0f281e] text-xs font-semibold flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleLaunchCapture("camera")}
                className="py-3 px-4 rounded-2xl bg-[#006948] text-white text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-[#004d34] active:scale-[0.98] transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <span>Take Photo</span>
              </button>
              <button
                type="button"
                onClick={() => handleLaunchCapture("gallery")}
                className="py-3 px-4 rounded-2xl bg-[#f8f6f2] text-[#0f281e] text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-[#efece4] active:scale-[0.98] transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <span>Gallery</span>
              </button>
            </div>

            <p className="text-[11px] font-medium text-[#4a6557] text-center bg-[#f8f6f2] py-2 px-3 rounded-xl">
              {activeOption.tip}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};