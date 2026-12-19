import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { format, isThisWeek, isToday } from "date-fns";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";
import { PullToRefresh } from "@/components/mobile/PullToRefresh";
import { getScoringLabel } from "@/components/ui/scoring-colors";
import { useToast } from "@/hooks/use-toast";

export interface MobileReportItem {
  id: string;
  type: "product" | "analysis";
  category: string;
  name: string;
  imageUrl: string | null;
  createdAt: string;
  score: number;
  reportId: string | undefined;
}

export type ReportsSortBy =
  | "newest"
  | "oldest"
  | "score-desc"
  | "score-asc"
  | "name-asc"
  | "name-desc";

export type ReportsRange = "week" | "month" | "3m" | "all";

interface MobileReportsRedesignProps {
  reports: MobileReportItem[];
  filteredReports: MobileReportItem[];
  displayReports: MobileReportItem[];
  isLoading: boolean;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  sortBy: ReportsSortBy;
  onSortChange: (sort: ReportsSortBy) => void;
  range: ReportsRange;
  onRangeChange: (range: ReportsRange) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onReportClick: (report: MobileReportItem) => void;
  onRefresh: () => Promise<void>;
  hasMore: boolean;
  loadMoreRef?: React.RefObject<HTMLDivElement>;
}

const SORT_OPTIONS: Array<{ id: ReportsSortBy; label: string }> = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "score-desc", label: "Highest score" },
  { id: "score-asc", label: "Lowest score" },
  { id: "name-asc", label: "Name (A–Z)" },
  { id: "name-desc", label: "Name (Z–A)" },
];

const RANGE_OPTIONS: Array<{ id: ReportsRange; label: string }> = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "3m", label: "3 months" },
  { id: "all", label: "All time" },
];

const CATEGORY_META: Record<
  string,
  { label: string; pillBg: string; pillText: string; iconBg: string; iconColor: string }
> = {
  skin: {
    label: "Skin",
    pillBg: "bg-[#e6f5ee]",
    pillText: "text-[#006948]",
    iconBg: "bg-[#e6f5ee]",
    iconColor: "text-[#006948]",
  },
  hair: {
    label: "Hair",
    pillBg: "bg-[#fef3c7]",
    pillText: "text-[#925400]",
    iconBg: "bg-[#fef3c7]",
    iconColor: "text-[#925400]",
  },
  hair_product: {
    label: "Hair Care",
    pillBg: "bg-[#fef3c7]",
    pillText: "text-[#925400]",
    iconBg: "bg-[#fef3c7]",
    iconColor: "text-[#925400]",
  },
  medicine: {
    label: "Medicine",
    pillBg: "bg-[#faebeb]",
    pillText: "text-[#be123c]",
    iconBg: "bg-[#faebeb]",
    iconColor: "text-[#be123c]",
  },
  cosmetic: {
    label: "Cosmetics",
    pillBg: "bg-[#e7f4fb]",
    pillText: "text-[#0369a1]",
    iconBg: "bg-[#e7f4fb]",
    iconColor: "text-[#0369a1]",
  },
  diet: {
    label: "Food",
    pillBg: "bg-[#eaf7ee]",
    pillText: "text-[#006948]",
    iconBg: "bg-[#eaf7ee]",
    iconColor: "text-[#006948]",
  },
};

function CategoryIcon({ category, className = "w-4 h-4" }: { category: string; className?: string }) {
  switch (category) {
    case "skin":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeDasharray="1 2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case "hair":
    case "hair_product":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M9 3c1 4 4 6 4 10a4 4 0 0 1-8 0c0-3 2-5 4-10z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15 5c1 3 3 5 3 8a3 3 0 0 1-6 0" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "medicine":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M10.5 5.5l8 8a4.95 4.95 0 1 1-7 7l-8-8a4.95 4.95 0 1 1 7-7z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 12l5 5" strokeLinecap="round" />
        </svg>
      );
    case "cosmetic":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M19 11l-3-3m1.5-1.5a2.12 2.12 0 1 0-3-3L11 7l6 6 3.5-3.5z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 7L5 13a4.24 4.24 0 0 0 0 6l0 0a4.24 4.24 0 0 0 6 0l6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "diet":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
          <path d="M12 3a9 9 0 0 0-9 9c0 4.97 4.03 9 9 9s9-4.03 9-9" strokeLinecap="round" />
          <path d="M12 7c-2 0-3.5 1.5-3.5 3.5 0 2.5 3.5 5.5 3.5 5.5s3.5-3 3.5-5.5C15.5 8.5 14 7 12 7z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
  }
}

const FILTER_CATEGORIES = [
  { id: "all", label: "All", iconColor: "text-white" },
  { id: "skin", label: "Skin", iconColor: "text-[#006948]" },
  { id: "hair", label: "Hair", iconColor: "text-[#925400]" },
  { id: "medicine", label: "Medicine", iconColor: "text-[#be123c]" },
  { id: "cosmetic", label: "Cosmetics", iconColor: "text-[#0369a1]" },
  { id: "diet", label: "Food", iconColor: "text-[#006948]" },
  { id: "hair_product", label: "Hair Care", iconColor: "text-[#925400]" },
];

export const MobileReportsRedesign: React.FC<MobileReportsRedesignProps> = ({
  reports,
  filteredReports,
  displayReports,
  isLoading,
  searchTerm,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  sortBy,
  onSortChange,
  range,
  onRangeChange,
  hasActiveFilters,
  onClearFilters,
  onReportClick,
  onRefresh,
  hasMore,
  loadMoreRef,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [sortOpen, setSortOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

  // Summary metrics
  const avgScore = useMemo(() => {
    const scored = reports.filter((r) => typeof r.score === "number" && r.score > 0);
    if (!scored.length) return null;
    return Math.round(scored.reduce((sum, r) => sum + r.score, 0) / scored.length);
  }, [reports]);

  const categorySummary = useMemo(() => {
    const unique = Array.from(new Set(reports.map((r) => r.category)))
      .map((cat) => CATEGORY_META[cat]?.label || cat)
      .slice(0, 2);
    if (unique.length === 0) return "your scans";
    if (unique.length === 1) return unique[0];
    return `${unique[0]} & ${unique[1]}`;
  }, [reports]);

  // Group displayed reports into Today / This Week / Earlier
  const groupedSections = useMemo(() => {
    const today: MobileReportItem[] = [];
    const thisWeek: MobileReportItem[] = [];
    const earlier: MobileReportItem[] = [];

    displayReports.forEach((r) => {
      const d = new Date(r.createdAt);
      if (isToday(d)) today.push(r);
      else if (isThisWeek(d, { weekStartsOn: 1 })) thisWeek.push(r);
      else earlier.push(r);
    });

    const sections: Array<{ title: string; items: MobileReportItem[] }> = [];
    if (today.length) sections.push({ title: "Today", items: today });
    if (thisWeek.length) sections.push({ title: "This Week", items: thisWeek });
    if (earlier.length) sections.push({ title: "Earlier", items: earlier });
    return sections;
  }, [displayReports]);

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

  const getScoreTone = (score: number) => {
    if (score >= 75) return "text-[#006948]";
    if (score >= 55) return "text-[#925400]";
    return "text-[#be123c]";
  };

  return (
    <div
      className="min-h-screen w-full font-sans text-[#152920] antialiased select-none"
      style={{
        background:
          "radial-gradient(circle at 12% 10%, rgb(232, 244, 236) 0%, transparent 45%), radial-gradient(circle at 90% 40%, rgb(245, 236, 224) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgb(229, 240, 238) 0%, transparent 50%), rgb(248, 246, 242)",
      }}
      onClick={() => {
        if (sortOpen) setSortOpen(false);
        if (profileOpen) setProfileOpen(false);
      }}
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
              onClick={() => {
                setSortOpen(false);
                setProfileOpen((v) => !v);
              }}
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

      <PullToRefresh onRefresh={onRefresh}>
        {/* Main Content: Health Reports */}
        <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-4">
          {/* Editorial Header & Summary Metrics */}
          <section className="flex flex-col gap-2 px-1">
            <span className="text-[11px] font-semibold tracking-widest uppercase text-[#3f594b]">
              Health Reports
            </span>
            <div className="flex items-end justify-between gap-2">
              <h1 className="text-[28px] font-bold tracking-tight text-[#0f281e] leading-none">Reports</h1>
              {avgScore !== null && (
                <span className="text-[11px] font-semibold text-[#006948] px-3 py-1 rounded-full bg-white/75 backdrop-blur-md shadow-[0_2px_10px_rgba(0,0,0,0.02)] tabular-nums">
                  Avg Score {avgScore}
                </span>
              )}
            </div>
            <p className="font-serif text-[15px] leading-snug text-[#2c473a] mt-0.5">
              {reports.length > 0 ? (
                <>
                  <span className="tabular-nums">{reports.length}</span>{" "}
                  {reports.length === 1 ? "report" : "reports"} recorded across{" "}
                  <span className="italic text-[#006948] font-medium">{categorySummary}</span>.
                </>
              ) : (
                <>
                  Your analysis archive —{" "}
                  <span className="italic text-[#006948] font-medium">scan an item</span> to save your first report.
                </>
              )}
            </p>
          </section>

          {/* Search & Sort */}
          <section className="flex items-center gap-2.5 relative">
            <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/80 backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.02)]">
              <svg className="w-4 h-4 text-[#4a6557] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search reports..."
                aria-label="Search reports"
                className="w-full bg-transparent border-none p-0 text-[13px] text-[#0f281e] placeholder-[#4a6557] focus:ring-0 focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange("")}
                  className="text-[#4a6557] hover:text-[#0f281e] text-xs px-1"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                aria-label="Sort reports"
                aria-expanded={sortOpen}
                onClick={() => setSortOpen((v) => !v)}
                className={`w-10 h-10 rounded-2xl backdrop-blur-md flex items-center justify-center active:scale-95 transition-all shadow-[0_4px_16px_rgba(0,0,0,0.02)] ${
                  sortOpen
                    ? "bg-[#006948] text-white"
                    : "bg-white/80 text-[#3f594b] hover:text-[#006948] hover:bg-white"
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {sortOpen && (
                <div className="absolute right-0 top-12 w-44 p-1.5 rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.1)] z-50 flex flex-col gap-0.5">
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSortChange(opt.id);
                          setSortOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-[12px] transition-colors flex items-center justify-between ${
                          active
                            ? "bg-[#e6f5ee] text-[#006948] font-semibold"
                            : "text-[#0f281e] hover:bg-[#f8f6f2] font-medium"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Category Icon Filter Bar & Timeframe Strip */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden -mx-5 px-5 py-0.5">
              {FILTER_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-label={cat.label}
                    onClick={() => onCategoryChange(cat.id)}
                    className={`group flex items-center gap-1.5 py-2 rounded-full text-[12px] flex-shrink-0 transition-all ${
                      active
                        ? "px-3.5 bg-[#006948] text-white font-semibold shadow-sm"
                        : "px-3 bg-white/75 backdrop-blur-md text-[#3f594b] hover:bg-white font-medium shadow-[0_2px_10px_rgba(0,0,0,0.02)]"
                    }`}
                  >
                    <CategoryIcon
                      category={cat.id}
                      className={`w-4 h-4 ${active ? "text-white" : cat.iconColor}`}
                    />
                    <span
                      className={
                        active
                          ? "whitespace-nowrap"
                          : "max-w-0 overflow-hidden opacity-0 group-hover:max-w-[80px] group-hover:opacity-100 transition-all duration-300 whitespace-nowrap"
                      }
                    >
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Timeframe Filter Strip */}
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden -mx-5 px-5 py-0.5">
              {RANGE_OPTIONS.map((opt) => {
                const active = range === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onRangeChange(opt.id)}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] flex-shrink-0 transition-colors ${
                      active
                        ? "bg-[#0f281e] text-white font-semibold"
                        : "bg-white/70 text-[#3f594b] hover:bg-white font-medium"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="px-3 py-1.5 rounded-full text-[11px] font-semibold text-[#be123c] bg-[#faebeb]/80 hover:bg-[#faebeb] flex-shrink-0 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </section>

          {/* Loading Skeleton */}
          {isLoading ? (
            <section className="flex flex-col gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[76px] rounded-[1.5rem] bg-white/60 backdrop-blur-md animate-pulse"
                />
              ))}
            </section>
          ) : filteredReports.length === 0 ? (
            /* Empty State */
            <section className="p-6 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#e6f5ee] text-[#006948] flex items-center justify-center">
                <CategoryIcon category="all" className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[15px] font-bold text-[#0f281e]">
                  {hasActiveFilters ? "No matching reports" : "No reports yet"}
                </h2>
                <p className="text-[12px] text-[#4a6557] mt-1">
                  {hasActiveFilters
                    ? "Try clearing your search or switching the timeframe."
                    : "Scan a product, meal, skin, or hair to see your reports here."}
                </p>
              </div>
              <button
                type="button"
                onClick={hasActiveFilters ? onClearFilters : () => navigate("/scan")}
                className="px-4 py-2 rounded-full bg-[#006948] text-white text-[12px] font-semibold hover:bg-[#004d34] active:scale-95 transition-all"
              >
                {hasActiveFilters ? "Clear filters" : "Start a scan"}
              </button>
            </section>
          ) : (
            /* Time-Grouped Reports List */
            <div className="flex flex-col gap-5">
              {groupedSections.map((section) => {
                const sectionDate = section.items[0]?.createdAt
                  ? format(new Date(section.items[0].createdAt), "MMM d")
                  : "";
                return (
                  <section key={section.title} className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-semibold tracking-wider uppercase text-[#3f594b]">
                        {section.title}
                      </span>
                      <span className="text-[11px] font-medium text-[#4a6557]">{sectionDate}</span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {section.items.map((report) => {
                        const meta = CATEGORY_META[report.category] || {
                          label: report.category,
                          pillBg: "bg-[#e6f5ee]",
                          pillText: "text-[#006948]",
                          iconBg: "bg-[#e6f5ee]",
                          iconColor: "text-[#006948]",
                        };
                        const imgKey = `${report.type}-${report.id}`;
                        const showImage = Boolean(report.imageUrl) && !brokenImages[imgKey];
                        const roundedScore = Math.round(report.score || 0);

                        return (
                          <button
                            key={imgKey}
                            type="button"
                            onClick={() => onReportClick(report)}
                            className="group w-full p-3.5 rounded-[1.5rem] bg-white/80 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.03)] hover:bg-white/95 active:scale-[0.99] transition-all duration-300 flex items-center justify-between gap-3 text-left"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              {/* Actual Report Image (with category icon fallback) */}
                              <div
                                className={`w-11 h-11 rounded-2xl overflow-hidden flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform ${
                                  showImage ? "bg-[#f1efe9] ring-1 ring-[#0f281e]/5" : `${meta.iconBg} ${meta.iconColor}`
                                }`}
                              >
                                {showImage ? (
                                  <img
                                    src={report.imageUrl!}
                                    alt={report.name}
                                    loading="lazy"
                                    onError={() =>
                                      setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                                    }
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <CategoryIcon category={report.category} className="w-5 h-5" />
                                )}
                              </div>

                              <div className="min-w-0">
                                <span className="text-[14px] font-semibold text-[#0f281e] block truncate">
                                  {report.name}
                                </span>
                                <div className="flex items-center gap-2 mt-1">
                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.pillBg} ${meta.pillText}`}
                                  >
                                    {meta.label}
                                  </span>
                                  <span className="text-[11px] text-[#4a6557] truncate">
                                    {format(new Date(report.createdAt), "MMM d")}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 flex-shrink-0">
                              {roundedScore > 0 && (
                                <div className="flex flex-col items-end">
                                  <span className={`text-[11px] font-semibold ${getScoreTone(roundedScore)}`}>
                                    {getScoringLabel(roundedScore)}
                                  </span>
                                  <span className="text-[16px] font-bold text-[#0f281e] tabular-nums leading-tight">
                                    {roundedScore}
                                  </span>
                                </div>
                              )}
                              <svg
                                className="w-4 h-4 text-[#4a6557] group-hover:translate-x-0.5 transition-transform"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                viewBox="0 0 24 24"
                              >
                                <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {/* Infinite scroll sentinel */}
              {hasMore && <div ref={loadMoreRef} className="h-8" />}
            </div>
          )}
        </main>
      </PullToRefresh>

      {/* Fluid Floating Pill Dock Navigation (Reports Active) */}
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
            aria-current={isNavActive("/reports") ? "page" : undefined}
            onClick={() => navigate("/reports")}
            className={`flex items-center justify-center w-11 h-11 rounded-full transition-all ${
              isNavActive("/reports")
                ? "bg-[#006948] text-white shadow-sm"
                : "text-[#3f594b] hover:text-[#006948] hover:bg-white/50"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path d="M18 20V10" strokeLinecap="round" />
              <path d="M12 20V4" strokeLinecap="round" />
              <path d="M6 20v-6" strokeLinecap="round" />
            </svg>
          </button>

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
    </div>
  );
};