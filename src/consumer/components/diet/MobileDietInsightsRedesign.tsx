import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { MEDIKNO_LOGO_URL } from "@/lib/constants";

export interface DietSkinInsight {
  id: string;
  insight_title: string;
  insight_body: string;
  created_at?: string;
}

interface MobileDietInsightsRedesignProps {
  insights: DietSkinInsight[];
  skinTrend: { count: number; avg: number } | null;
  dietWindow: { days: number; avgKcal: number; avgSugar: number } | null;
  todayMealsCount: number;
}

export function MobileDietInsightsRedesign({
  insights,
  skinTrend,
  dietWindow,
  todayMealsCount,
}: MobileDietInsightsRedesignProps) {
  const navigate = useNavigate();
  const [openTiles, setOpenTiles] = useState<Record<string, boolean>>({});
  const [showUnlockNote, setShowUnlockNote] = useState(false);

  const toggleTile = (key: string) => {
    setOpenTiles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const statTiles = [
    {
      key: "kcal",
      label: "Avg kcal/day",
      value: `${dietWindow?.avgKcal ?? 0}`,
      detail: "Last 30 days",
      accent: false,
    },
    {
      key: "sugar",
      label: "Avg sugar/day",
      value: `${dietWindow?.avgSugar ?? 0}g`,
      detail: "Last 30 days",
      accent: false,
    },
    {
      key: "skin",
      label: "Skin scans",
      value: `${skinTrend?.count ?? 0}`,
      detail: "Last 30 days",
      accent: true,
    },
    {
      key: "meals",
      label: "Meals logged",
      value: `${todayMealsCount}`,
      detail: "Today",
      accent: false,
    },
  ];

  return (
    <div
      className="min-h-screen font-sans text-[#152920] antialiased select-none"
      style={{
        background:
          "radial-gradient(circle at 12% 10%, rgb(232, 244, 236) 0%, transparent 45%), radial-gradient(circle at 90% 40%, rgb(245, 236, 224) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgb(229, 240, 238) 0%, transparent 50%), rgb(248, 246, 242)",
      }}
    >
      {/* Frosted Header */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#F8F6F2]/80 backdrop-blur-xl">
        <div className="h-14 px-5 flex items-center justify-between relative max-w-md mx-auto">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2.5"
          >
            <div className="w-7 h-7 rounded-lg bg-white/90 ring-1 ring-[#0f281e]/10 flex items-center justify-center shadow-sm overflow-hidden p-0.5">
              <img
                src={MEDIKNO_LOGO_URL}
                alt="Medikno Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-semibold tracking-tight text-[17px] text-[#003824]">
              Medikno
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            aria-label="Profile, notifications, and plan"
            className="relative w-8 h-8 rounded-full bg-white/80 backdrop-blur-md flex items-center justify-center text-[#006948] hover:bg-white active:scale-95 transition-all shadow-sm"
          >
            <svg
              className="w-4 h-4 text-[#006948]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              viewBox="0 0 24 24"
            >
              <path
                d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#f43f5e] ring-2 ring-white" />
          </button>
        </div>
      </header>

      <main className="w-full max-w-md mx-auto pt-[60px] pb-28 px-5 flex flex-col gap-4">
        {/* Editorial Title Row */}
        <section className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/diet")}
              aria-label="Back to Diet"
              className="w-8 h-8 rounded-full bg-white/80 flex items-center justify-center text-[#0f281e] hover:bg-white active:scale-95 transition-all shadow-sm"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  d="M15 18l-6-6 6-6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <h1 className="font-serif text-[26px] leading-tight tracking-tight text-[#0f281e]">
              Diet Insights
            </h1>
          </div>
          <span className="text-[11px] font-medium text-[#4a6557]">
            Hover or tap
          </span>
        </section>

        {/* 2x2 Minimalist Stat Tiles */}
        <section className="grid grid-cols-2 gap-3">
          {statTiles.map((tile) => {
            const isOpen = !!openTiles[tile.key];
            return (
              <button
                key={tile.key}
                type="button"
                onClick={() => toggleTile(tile.key)}
                className="group p-4 rounded-[1.4rem] bg-white/80 backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.02)] text-left hover:bg-white active:scale-[0.99] transition-all"
              >
                <span className="text-[11px] font-medium text-[#4a6557] block">
                  {tile.label}
                </span>
                <span
                  className={`text-[26px] font-bold tabular-nums block mt-1 ${
                    tile.accent ? "text-[#006948]" : "text-[#0f281e]"
                  }`}
                >
                  {tile.value}
                </span>
                <span
                  className={`text-[10px] text-[#3f594b] block overflow-hidden transition-all duration-300 ${
                    isOpen
                      ? "max-h-6 opacity-100 mt-0.5"
                      : "max-h-0 opacity-0 group-hover:max-h-6 group-hover:opacity-100 group-hover:mt-0.5"
                  }`}
                >
                  {tile.detail}
                </span>
              </button>
            );
          })}
        </section>

        {/* Personalised Insights Strip / Feed */}
        {insights.length === 0 ? (
          <section className="p-4 rounded-[1.4rem] bg-white/75 backdrop-blur-sm shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#0f281e]">
                Personalised Insights
              </span>
              <button
                type="button"
                onClick={() => setShowUnlockNote((prev) => !prev)}
                className="px-2.5 py-1 rounded-full bg-[#e6f5ee] text-[#006948] text-[11px] font-semibold active:scale-95 transition-transform"
              >
                14+ days
              </button>
            </div>
            {showUnlockNote && (
              <p className="text-[12px] text-[#4a6557] leading-relaxed">
                Log meals and skin scans for 14+ days to unlock personalised
                insights.
              </p>
            )}
          </section>
        ) : (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[13px] font-semibold text-[#0f281e] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#006948]" />
                Personalised Insights
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#e6f5ee] text-[#006948] text-[11px] font-semibold">
                {insights.length} {insights.length === 1 ? "insight" : "insights"}
              </span>
            </div>

            {insights.map((item) => (
              <article
                key={item.id}
                className="p-4 rounded-[1.4rem] bg-white/80 backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.02)] flex flex-col gap-1.5"
              >
                <h2 className="text-[14px] font-semibold text-[#0f281e] leading-snug">
                  {item.insight_title}
                </h2>
                <p className="text-[12.5px] text-[#4a6557] leading-relaxed">
                  {item.insight_body}
                </p>
              </article>
            ))}
          </section>
        )}
      </main>

      {/* Floating Pill Dock Navigation (More Active) */}
      <nav className="fixed bottom-4 left-0 right-0 max-w-sm mx-auto z-40 px-5">
        <div className="flex justify-around items-center h-14 rounded-full bg-white/80 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            aria-label="Home"
            className="flex items-center justify-center w-11 h-11 rounded-full text-[#3f594b] hover:text-[#006948] hover:bg-white/50 transition-all"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path
                d="M3 10.5l9-7.5 9 7.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-4.5h-2v4.5A1.5 1.5 0 0 1 9.5 21h-5A1.5 1.5 0 0 1 3 19.5z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => navigate("/scan")}
            aria-label="Scan"
            className="flex items-center justify-center w-11 h-11 rounded-full text-[#3f594b] hover:text-[#006948] hover:bg-white/50 transition-all"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path
                d="M4 8V6a2 2 0 0 1 2-2h2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16 4h2a2 2 0 0 1 2 2v2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M20 16v2a2 2 0 0 1-2 2h-2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8 20H6a2 2 0 0 1-2-2v-2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => navigate("/reports")}
            aria-label="Reports"
            className="flex items-center justify-center w-11 h-11 rounded-full text-[#3f594b] hover:text-[#006948] hover:bg-white/50 transition-all"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="M18 20V10" strokeLinecap="round" />
              <path d="M12 20V4" strokeLinecap="round" />
              <path d="M6 20v-6" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            aria-label="More"
            aria-current="page"
            className="flex items-center justify-center w-11 h-11 rounded-full bg-[#006948] text-white transition-all shadow-sm"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
            >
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
}