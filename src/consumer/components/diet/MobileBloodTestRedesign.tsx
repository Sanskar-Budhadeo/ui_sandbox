import React, { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";

export interface BloodTestResult {
  summary?: string;
  markers?: Array<{
    name?: string;
    value?: string | number;
    unit?: string;
    status?: string;
    note?: string;
  }>;
  swaps?: Array<
    | string
    | {
        from?: string;
        to?: string;
        swap?: string;
        food?: string;
        reason?: string;
        why?: string;
        marker?: string;
      }
  >;
}

export interface BloodTestHistoryItem {
  id: string;
  created_at: string;
  summary?: string;
  markers?: BloodTestResult["markers"];
  swaps?: BloodTestResult["swaps"];
}

interface MobileBloodTestRedesignProps {
  analyzing: boolean;
  result: BloodTestResult | null;
  history: BloodTestHistoryItem[];
  onUploadFile: (file: File) => void;
  onSelectHistory: (item: BloodTestHistoryItem) => void;
  onResetResult: () => void;
}

export const MobileBloodTestRedesign: React.FC<MobileBloodTestRedesignProps> = ({
  analyzing,
  result,
  history,
  onUploadFile,
  onSelectHistory,
  onResetResult,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const getMarkerBadge = (status?: string) => {
    const s = (status || "").toLowerCase();
    if (s.includes("high") || s.includes("low") || s.includes("deficient") || s.includes("elevated")) {
      return "bg-[#faebeb] text-[#be123c]";
    }
    if (s.includes("border") || s.includes("moderate")) {
      return "bg-[#fef3c7] text-[#925400]";
    }
    return "bg-[#e6f5ee] text-[#006948]";
  };

  return (
    <div
      className="min-h-screen w-full font-sans text-[#152920] antialiased select-none"
      style={{
        background:
          "radial-gradient(circle at 12% 10%, rgb(232, 244, 236) 0%, transparent 45%), radial-gradient(circle at 90% 40%, rgb(245, 236, 224) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgb(229, 240, 238) 0%, transparent 50%), rgb(248, 246, 242)",
      }}
      onClick={() => profileOpen && setProfileOpen(false)}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadFile(file);
          e.target.value = "";
        }}
      />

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
            <h1 className="font-serif text-[26px] leading-tight tracking-tight text-[#0f281e]">Blood Test</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="px-3 py-1 rounded-full bg-white/75 text-[11px] font-medium text-[#3f594b] hover:bg-white transition-colors"
          >
            How it works
          </button>
        </section>

        {/* Progressive Disclosure Note */}
        {showInfo && (
          <div className="p-3.5 rounded-2xl bg-[#e6f5ee] text-[12px] text-[#0f281e] leading-relaxed">
            Upload your blood report (PDF or image) to get specific Indian food swaps tailored to your markers, not generic advice.
          </div>
        )}

        {/* Upload Hero OR Analysis Result */}
        {!result ? (
          <>
            <section className="p-6 rounded-[1.75rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#fef3c7] text-[#925400] flex items-center justify-center">
                {analyzing ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                    <path d="M9 3h6M10 3v5l-4.5 9a2 2 0 0 0 1.8 2.9h9.4a2 2 0 0 0 1.8-2.9L14 8V3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="text-[16px] font-semibold text-[#0f281e]">
                  {analyzing ? "Analyzing blood report..." : "Upload blood report"}
                </h2>
                <p className="text-[12px] text-[#4a6557]">
                  {analyzing ? "Extracting markers & Indian food swaps" : "Specific Indian food swaps"}
                </p>
              </div>

              <button
                type="button"
                disabled={analyzing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 px-5 rounded-full bg-[#006948] text-white text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-[#004d34] active:scale-[0.99] transition-all shadow-sm disabled:opacity-60"
              >
                {analyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                <span>{analyzing ? "Analyzing..." : "Upload Report"}</span>
              </button>

              <span className="text-[11px] font-medium text-[#4a6557]">PDF or image</span>
            </section>

            {/* Recent Saved Reports */}
            {history.length > 0 && (
              <section className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                  Recent Reports
                </span>
                <div className="flex flex-col gap-2">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectHistory(item)}
                      className="w-full p-3.5 rounded-[1.35rem] bg-white/75 backdrop-blur-sm hover:bg-white transition-all shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <span className="text-[13px] font-semibold text-[#0f281e] block truncate">
                          {item.summary || "Blood Report Analysis"}
                        </span>
                        <span className="text-[11px] text-[#4a6557] block mt-0.5">
                          {item.created_at ? format(new Date(item.created_at), "d MMM yyyy") : ""}
                          {item.markers?.length ? ` · ${item.markers.length} markers` : ""}
                        </span>
                      </div>
                      <svg className="w-4 h-4 text-[#4a6557] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Summary Card */}
            <section className="p-4 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#006948]">Summary</span>
                <button
                  type="button"
                  onClick={onResetResult}
                  className="px-3 py-1 rounded-full bg-[#e6f5ee] text-[#006948] text-[11px] font-semibold hover:bg-[#d5efe3] transition-colors"
                >
                  Upload another
                </button>
              </div>
              <p className="text-[13px] text-[#0f281e] leading-relaxed">
                {result.summary || "Your blood markers have been analyzed."}
              </p>
            </section>

            {/* Markers */}
            {Array.isArray(result.markers) && result.markers.length > 0 && (
              <section className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                  Key Markers
                </span>
                <div className="p-3.5 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col gap-2.5">
                  {result.markers.map((m, idx) => (
                    <React.Fragment key={`${m.name}-${idx}`}>
                      {idx > 0 && <div className="h-px bg-[#0f281e]/5" />}
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[13px] font-semibold text-[#0f281e] block truncate">
                            {m.name || "Marker"}
                          </span>
                          {m.note && <span className="text-[11px] text-[#4a6557] block">{m.note}</span>}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {m.value !== undefined && (
                            <span className="text-[12px] font-semibold text-[#0f281e] tabular-nums">
                              {m.value} {m.unit || ""}
                            </span>
                          )}
                          {m.status && (
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${getMarkerBadge(m.status)}`}>
                              {m.status}
                            </span>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </section>
            )}

            {/* Indian Food Swaps */}
            {Array.isArray(result.swaps) && result.swaps.length > 0 && (
              <section className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b] px-1">
                  Indian Food Swaps
                </span>
                <div className="flex flex-col gap-2">
                  {result.swaps.map((s, idx) => {
                    const isObj = typeof s === "object" && s !== null;
                    const headline = isObj
                      ? s.from && s.to
                        ? `${s.from} → ${s.to}`
                        : s.swap || s.food || "Recommended swap"
                      : String(s);
                    const sub = isObj ? s.reason || s.why || s.marker : undefined;
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-[1.35rem] bg-white/80 backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex flex-col gap-1"
                      >
                        <span className="text-[13px] font-semibold text-[#0f281e]">{headline}</span>
                        {sub && <span className="text-[11px] text-[#4a6557] leading-snug">{sub}</span>}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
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