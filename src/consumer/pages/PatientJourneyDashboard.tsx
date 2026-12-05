import React from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { usePatientJourneyData } from "@/consumer/hooks/usePatientJourneyData";
import { ScoreTrendChart } from "@/consumer/components/journey/ScoreTrendChart";
import { UnifiedHealthTimeline } from "@/consumer/components/journey/UnifiedHealthTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import {
  Scan,
  Sparkles,
  Wind,
  Calendar,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Trophy,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Plus,
  User as UserIcon,
} from "lucide-react";
import {
  getScoringTextColor,
  getScoringBgColor,
  getScoringLabel,
} from "@/components/ui/scoring-colors";
import { cn } from "@/lib/utils";
import { format, formatDistanceToNow } from "date-fns";

const PatientJourneyDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    healthScores,
    chartData,
    timelineEvents,
    milestones,
    visitHistory,
    isLoading,
  } = usePatientJourneyData();

  const quickActions = [
    {
      icon: Sparkles,
      label: "Skin Analysis",
      description: "Analyze your skin health",
      onClick: () => navigate("/scan/skin"),
      tone: "skin" as const,
    },
    {
      icon: Wind,
      label: "Hair Analysis",
      description: "Check your hair condition",
      onClick: () => navigate("/scan/hair"),
      tone: "hair" as const,
    },
    {
      icon: Scan,
      label: "Scan Product",
      description: "Check a medicine or cosmetic",
      onClick: () => navigate("/scan"),
      tone: "cosmetic" as const,
    },
    {
      icon: Calendar,
      label: "View Reports",
      description: "See detailed reports",
      onClick: () => navigate("/reports"),
      tone: "medicine" as const,
    },
  ];

  // Mobile path keeps the existing template untouched.
  if (isLoading) {
    return (
      <div className="min-h-[350px] bg-background flex items-center justify-center py-12">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading your journey...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* ---------------- MOBILE / TABLET (< lg) ---------------- */}
      <div className="lg:hidden">
        <MobilePageTemplate animateContent={false}>
          <MobileJourneyTimelineView
            healthScores={healthScores}
            chartData={chartData}
            timelineEvents={timelineEvents}
            milestones={milestones}
            visitHistory={visitHistory}
            onNewScan={() => navigate("/scan/skin")}
            onSkin={() => navigate("/scan/skin")}
            onHair={() => navigate("/scan/hair")}
            onEventClick={(href) => navigate(href)}
          />
        </MobilePageTemplate>
      </div>

      {/* ---------------- DESKTOP (≥ lg) ---------------- */}
      <div
        className="hidden lg:block w-full"
        style={{
          background:
            "radial-gradient(ellipse 80% 40% at 50% -10%, hsl(var(--ld-accent-tint) / 0.5) 0%, hsl(var(--background)) 60%)",
        }}
      >
        <DesktopJourney
          healthScores={healthScores}
          chartData={chartData}
          timelineEvents={timelineEvents}
          milestones={milestones}
          visitHistory={visitHistory}
          quickActions={quickActions}
          onNewScan={() => navigate("/scan/skin")}
          onViewAllVisits={() => navigate("/doctor-visits")}
        />
      </div>
    </>
  );
};

/* ============================================================ */
/* Desktop layout                                                */
/* ============================================================ */

interface DesktopJourneyProps {
  healthScores: ReturnType<typeof usePatientJourneyData>["healthScores"];
  chartData: ReturnType<typeof usePatientJourneyData>["chartData"];
  timelineEvents: ReturnType<typeof usePatientJourneyData>["timelineEvents"];
  milestones: ReturnType<typeof usePatientJourneyData>["milestones"];
  visitHistory: ReturnType<typeof usePatientJourneyData>["visitHistory"];
  quickActions: Array<{
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    description: string;
    onClick: () => void;
    tone: "skin" | "hair" | "cosmetic" | "medicine";
  }>;
  onNewScan: () => void;
  onViewAllVisits: () => void;
}

const DesktopJourney: React.FC<DesktopJourneyProps> = ({
  healthScores,
  chartData,
  timelineEvents,
  milestones,
  visitHistory,
  quickActions,
  onNewScan,
  onViewAllVisits,
}) => {
  const overall = healthScores.find((s) => s.category === "Overall Health");
  const overallScore = overall?.score ?? 0;
  const previous = overall?.previousScore ?? null;
  const delta = previous != null ? overallScore - previous : null;
  const tierLabel = getScoringLabel(overallScore);
  const tierTextClass = getScoringTextColor(overallScore);
  const tierBgClass = getScoringBgColor(overallScore);

  const subScores = healthScores.filter((s) => s.category !== "Overall Health");
  const lastEvent = timelineEvents[0];

  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
      {/* Page header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="sr-only">My Health Journey</h1>
          <p className="text-sm text-muted-foreground">
            {lastEvent
              ? `Last activity · ${formatDistanceToNow(new Date(lastEvent.date), { addSuffix: true })}`
              : "Start your first scan to begin tracking"}
          </p>
        </div>
        <Button onClick={onNewScan} className="rounded-full">
          <Plus className="h-4 w-4 mr-1.5" />
          New Scan
        </Button>
      </motion.div>

      {/* HERO BAND */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className={cn(
          "relative overflow-hidden rounded-2xl border border-border/60 p-8",
          "bg-gradient-to-br from-card via-card to-card",
        )}
      >
        {/* tier-tinted glow */}
        <div
          className={cn(
            "absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl opacity-30",
            tierBgClass,
          )}
        />
        <div className="absolute -bottom-32 -left-20 w-80 h-80 rounded-full blur-3xl opacity-20 bg-primary" />

        <div className="relative grid grid-cols-12 gap-8 items-center">
          {/* Big animated score ring */}
          <div className="col-span-4 flex justify-center">
            <DesktopScoreRing score={overallScore} tierTextClass={tierTextClass} tierLabel={tierLabel} />
          </div>

          {/* Right side */}
          <div className="col-span-8">
            <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              Overall health
            </div>
            <div className="text-2xl font-bold text-foreground mt-1 mb-1">
              {overallScore === 0
                ? "Start your first analysis to see your score"
                : delta != null && delta > 0
                  ? `You improved ${delta} ${delta === 1 ? "point" : "points"} since last scan`
                  : delta != null && delta < 0
                    ? `Score dropped ${Math.abs(delta)} ${Math.abs(delta) === 1 ? "point" : "points"} — let's bounce back`
                    : `You're holding ${tierLabel.toLowerCase()} — keep it up`}
            </div>
            {delta != null && delta !== 0 && (
              <div
                className={cn(
                  "inline-flex items-center gap-1 text-sm font-medium",
                  delta > 0 ? "text-scoring-excellent" : "text-scoring-poor",
                )}
              >
                {delta > 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {delta > 0 ? "+" : ""}
                {delta} vs previous
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 mt-5">
              {subScores.length > 0 ? (
                subScores.map((s) => <SubScoreTile key={s.category} score={s} />)
              ) : (
                <>
                  <PlaceholderTile label="Skin" />
                  <PlaceholderTile label="Hair" />
                  <PlaceholderTile label="Bio age" />
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-12 gap-6">
        {/* Main column */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="col-span-12 xl:col-span-8 space-y-6"
        >
          <ScoreTrendChart data={chartData} />
          <UnifiedHealthTimeline events={timelineEvents} />
        </motion.div>

        {/* Sidebar */}
        <motion.aside
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="col-span-12 xl:col-span-4 space-y-6"
        >
          <QuickActionsCard actions={quickActions} />
          <MilestonesSidebar milestones={milestones} />
          <RecentVisitsSidebar visits={visitHistory} onViewAll={onViewAllVisits} />
        </motion.aside>
      </div>

      {healthScores.length === 0 && timelineEvents.length === 0 && (
        <div className="max-w-2xl mx-auto pt-2">
          <EmptyJourneyCard
            onSkin={() => onNewScan()}
            onHair={() => onNewScan()}
          />
        </div>
      )}
    </div>
  );
};

/* ============================================================ */
/* Desktop building blocks                                       */
/* ============================================================ */

const DesktopScoreRing: React.FC<{
  score: number;
  tierTextClass: string;
  tierLabel: string;
}> = ({ score, tierTextClass, tierLabel }) => {
  const r = 70;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (score / 100) * circumference;

  return (
    <div className="relative w-44 h-44">
      <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth="10"
        />
        <motion.circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className={cn("text-current", tierTextClass)}
          stroke="currentColor"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.4 }}
          className={cn("text-5xl font-bold", tierTextClass)}
        >
          {score}
        </motion.div>
        <div
          className={cn(
            "text-[10px] uppercase tracking-wider font-semibold mt-1",
            tierTextClass,
          )}
        >
          {tierLabel}
        </div>
        <div className="text-[10px] text-muted-foreground mt-0.5">out of 100</div>
      </div>
    </div>
  );
};

const SubScoreTile: React.FC<{
  score: { category: string; score: number; trend: "up" | "down" | "stable" };
}> = ({ score }) => {
  const textClass = getScoringTextColor(score.score);
  return (
    <div className="rounded-xl bg-background/70 backdrop-blur border border-border/60 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
          {score.category}
        </span>
        {score.trend === "up" && (
          <TrendingUp className="h-3 w-3 text-scoring-excellent" />
        )}
        {score.trend === "down" && (
          <TrendingDown className="h-3 w-3 text-scoring-poor" />
        )}
      </div>
      <div className={cn("text-2xl font-bold mt-1", textClass)}>
        {score.score}
        <span className="text-xs text-muted-foreground font-normal">/100</span>
      </div>
      <div className="mt-1.5 h-1 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full", getScoringBgColor(score.score))}
          style={{ width: `${score.score}%` }}
        />
      </div>
    </div>
  );
};

const PlaceholderTile: React.FC<{ label: string }> = ({ label }) => (
  <div className="rounded-xl bg-background/70 backdrop-blur border border-dashed border-border/60 p-3">
    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
      {label}
    </div>
    <div className="text-2xl font-bold text-muted-foreground/40 mt-1">—</div>
    <div className="text-[10px] text-muted-foreground/60 mt-1">No data yet</div>
  </div>
);

const QuickActionsCard: React.FC<{
  actions: DesktopJourneyProps["quickActions"];
}> = ({ actions }) => (
  <Card className="border-border/60 shadow-sm">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground">Quick Actions</h3>
      </div>
      <div className="space-y-1.5">
        {actions.map((action) => (
          <button
            key={action.label}
            onClick={action.onClick}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted/50 transition-all active:scale-[0.98] text-left group"
          >
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0",
                `bg-category-${action.tone}`,
              )}
            >
              <action.icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-foreground">
                {action.label}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {action.description}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-foreground transition-colors" />
          </button>
        ))}
      </div>
    </CardContent>
  </Card>
);

const MilestonesSidebar: React.FC<{
  milestones: DesktopJourneyProps["milestones"];
}> = ({ milestones }) => {
  const completed = milestones.filter((m) => m.completed).length;
  const list = milestones.slice(0, 5);

  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Trophy className="h-4 w-4 text-scoring-excellent" />
            Milestones
          </h3>
          <Badge variant="secondary" className="text-xs h-5 font-normal">
            {completed}/{milestones.length}
          </Badge>
        </div>
        {list.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3 text-center">
            Complete scans to unlock milestones.
          </p>
        ) : (
          <div className="space-y-3">
            {list.map((m) => {
              const pct = Math.min(100, (m.progress / m.target) * 100);
              return (
                <div key={m.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span
                      className={cn(
                        "font-medium truncate flex items-center gap-1.5",
                        m.completed
                          ? "text-scoring-excellent"
                          : "text-foreground",
                      )}
                    >
                      {m.completed && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {m.title}
                    </span>
                    <span className="text-muted-foreground shrink-0 ml-2">
                      {m.progress}/{m.target}
                    </span>
                  </div>
                  <Progress
                    value={pct}
                    className={cn(
                      "h-1.5",
                      m.completed && "[&>div]:bg-scoring-excellent",
                    )}
                  />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const RecentVisitsSidebar: React.FC<{
  visits: DesktopJourneyProps["visitHistory"];
  onViewAll: () => void;
}> = ({ visits, onViewAll }) => {
  const list = visits.slice(0, 4);
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            Recent Visits
          </h3>
          {visits.length > 0 && (
            <button
              onClick={onViewAll}
              className="text-xs text-primary hover:underline font-medium inline-flex items-center gap-0.5"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3 text-center">
            No visits recorded yet.
          </p>
        ) : (
          <div className="space-y-1">
            {list.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors"
              >
                {v.score !== undefined ? (
                  <div
                    className={cn(
                      "w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-semibold shrink-0",
                      getScoringBgColor(v.score),
                    )}
                  >
                    {v.score}
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <UserIcon className="h-4 w-4 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">
                    {v.doctorName}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {v.type} · {format(new Date(v.date), "MMM d, yyyy")}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

/* ============================================================ */
/* Mobile: Vertical Timeline View (Layout C)                     */
/* ============================================================ */

type MobileEventKind = "scan" | "skin" | "hair" | "visit" | "milestone" | "prescription";

interface MobileTimelineItem {
  id: string;
  kind: MobileEventKind;
  date: string;
  title: string;
  subtitle: string;
  delta?: number;
  score?: number;
  href?: string;
}

interface MobileJourneyProps {
  healthScores: ReturnType<typeof usePatientJourneyData>["healthScores"];
  chartData: ReturnType<typeof usePatientJourneyData>["chartData"];
  timelineEvents: ReturnType<typeof usePatientJourneyData>["timelineEvents"];
  milestones: ReturnType<typeof usePatientJourneyData>["milestones"];
  visitHistory: ReturnType<typeof usePatientJourneyData>["visitHistory"];
  onNewScan: () => void;
  onSkin: () => void;
  onHair: () => void;
  onEventClick: (href: string) => void;
}

type MobileFilter = "all" | "scans" | "visits" | "milestones";

const MobileJourneyTimelineView: React.FC<MobileJourneyProps> = ({
  healthScores,
  chartData,
  timelineEvents,
  milestones,
  visitHistory,
  onNewScan,
  onSkin,
  onHair,
  onEventClick,
}) => {
  const [filter, setFilter] = React.useState<MobileFilter>("all");

  const overall = healthScores.find((s) => s.category === "Overall Health");
  const skin = healthScores.find((s) => s.category === "Skin Health");
  const hair = healthScores.find((s) => s.category === "Hair Health");
  const overallScore = overall?.score ?? 0;
  const delta =
    overall?.previousScore != null ? overallScore - overall.previousScore : null;

  // Merge all sources into one chronological list
  const allItems: MobileTimelineItem[] = React.useMemo(() => {
    const items: MobileTimelineItem[] = [];

    timelineEvents.forEach((e) => {
      const isSkinAnalysis =
        e.type === "analysis" && e.metadata?.analysisType === "skin";
      const isHairAnalysis =
        e.type === "analysis" && e.metadata?.analysisType === "hair";
      const kind: MobileEventKind = isSkinAnalysis
        ? "skin"
        : isHairAnalysis
          ? "hair"
          : e.type === "scan"
            ? "scan"
            : e.type === "appointment"
              ? "visit"
              : e.type === "prescription"
                ? "prescription"
                : "scan";

      items.push({
        id: `tl-${e.id}`,
        kind,
        date: e.date,
        title: e.title,
        subtitle: e.description,
        score: typeof e.scoreChange === "number" ? e.scoreChange : undefined,
        href:
          kind === "skin"
            ? "/reports"
            : kind === "hair"
              ? "/reports"
              : kind === "scan"
                ? "/reports"
                : "/doctor-visits",
      });
    });

    visitHistory.forEach((v) => {
      // Skip ones already represented as analyses (same id pattern)
      if (items.some((i) => i.id === `tl-${v.id}`)) return;
      items.push({
        id: `vh-${v.id}`,
        kind: "visit",
        date: v.date,
        title: `${v.type} · ${v.doctorName}`,
        subtitle: v.clinicName,
        score: v.score,
        href: "/doctor-visits",
      });
    });

    milestones
      .filter((m) => m.completed)
      .forEach((m) => {
        items.push({
          id: `ms-${m.id}`,
          kind: "milestone",
          // milestones have no date — place them subtly using "now" so they
          // appear at the top only if nothing newer exists
          date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
          title: m.title,
          subtitle: m.description,
        });
      });

    return items.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [timelineEvents, visitHistory, milestones]);

  const filteredItems = React.useMemo(() => {
    if (filter === "all") return allItems;
    if (filter === "scans")
      return allItems.filter((i) =>
        ["scan", "skin", "hair"].includes(i.kind),
      );
    if (filter === "visits") return allItems.filter((i) => i.kind === "visit");
    if (filter === "milestones")
      return allItems.filter((i) => i.kind === "milestone");
    return allItems;
  }, [allItems, filter]);

  // Day counter: days since earliest event
  const dayCount = React.useMemo(() => {
    if (allItems.length === 0) return null;
    const earliest = allItems[allItems.length - 1].date;
    const days = Math.max(
      1,
      Math.floor(
        (Date.now() - new Date(earliest).getTime()) / (1000 * 60 * 60 * 24),
      ) + 1,
    );
    return days;
  }, [allItems]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="sr-only">My Journey</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {dayCount
              ? `Day ${dayCount} since you started`
              : "Begin your first scan to start tracking"}
          </p>
        </div>
        <Button
          size="sm"
          onClick={onNewScan}
          className="rounded-full h-8 px-3 text-xs"
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Scan
        </Button>
      </motion.div>

      {/* Compact Score Card */}
      {healthScores.length > 0 && (
        <CompactScoreCard
          overallScore={overallScore}
          delta={delta}
          chartData={chartData}
          skinScore={skin?.score}
          hairScore={hair?.score}
        />
      )}

      {/* Timeline section */}
      {allItems.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Your Timeline
            </h3>
            <TimelineFilterChips value={filter} onChange={setFilter} />
          </div>
          <JourneyTimeline items={filteredItems} onEventClick={onEventClick} />
        </div>
      ) : (
        <EmptyJourneyCard onSkin={onSkin} onHair={onHair} />
      )}
    </div>
  );
};

const CompactScoreCard: React.FC<{
  overallScore: number;
  delta: number | null;
  chartData: ReturnType<typeof usePatientJourneyData>["chartData"];
  skinScore?: number;
  hairScore?: number;
}> = ({ overallScore, delta, chartData, skinScore, hairScore }) => {
  const tierTextClass = getScoringTextColor(overallScore);
  const tierBgClass = getScoringBgColor(overallScore);

  // Build sparkline points from overall chart data
  const points = React.useMemo(() => {
    const overallSeries = chartData
      .map((d) => d.overall)
      .filter((v): v is number => v != null);
    if (overallSeries.length < 2) return null;
    const max = Math.max(...overallSeries, 100);
    const min = Math.min(...overallSeries, 0);
    const range = max - min || 1;
    const w = 60;
    const h = 24;
    const step = w / (overallSeries.length - 1);
    return overallSeries
      .map((v, i) => {
        const x = i * step;
        const y = h - ((v - min) / range) * h;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [chartData]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
      className={cn(
        "rounded-2xl p-4 border border-border/60 relative overflow-hidden",
        "bg-gradient-to-br from-card to-muted/30",
      )}
    >
      <div
        className={cn(
          "absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20",
          tierBgClass,
        )}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Health Score
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={cn("text-4xl font-black", tierTextClass)}>
              {overallScore}
            </span>
            <span className="text-xs text-muted-foreground">/100</span>
            {delta != null && delta !== 0 && (
              <span
                className={cn(
                  "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                  delta > 0
                    ? "bg-scoring-excellent/15 text-scoring-excellent"
                    : "bg-scoring-poor/15 text-scoring-poor",
                )}
              >
                {delta > 0 ? "↑" : "↓"} {delta > 0 ? "+" : ""}
                {delta}
              </span>
            )}
          </div>
        </div>
        {points && (
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
              Trend
            </p>
            <svg
              width="60"
              height="24"
              viewBox="0 0 60 24"
              className="mt-1"
              aria-hidden="true"
            >
              <polyline
                points={points}
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={tierTextClass}
              />
            </svg>
          </div>
        )}
      </div>
      <div className="relative grid grid-cols-3 gap-2 pt-3 mt-3 border-t border-border/60">
        <SubScoreMini label="Skin" value={skinScore} />
        <SubScoreMini label="Hair" value={hairScore} />
        <SubScoreMini label="Overall" value={overallScore} />
      </div>
    </motion.div>
  );
};

const SubScoreMini: React.FC<{ label: string; value?: number }> = ({
  label,
  value,
}) => (
  <div>
    <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
      {label}
    </p>
    {value != null ? (
      <p className={cn("text-base font-bold", getScoringTextColor(value))}>
        {value}
      </p>
    ) : (
      <p className="text-base font-bold text-muted-foreground/40">—</p>
    )}
  </div>
);

const TimelineFilterChips: React.FC<{
  value: MobileFilter;
  onChange: (v: MobileFilter) => void;
}> = ({ value, onChange }) => {
  const options: { id: MobileFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "scans", label: "Scans" },
    { id: "visits", label: "Visits" },
    { id: "milestones", label: "Wins" },
  ];
  return (
    <div className="flex gap-1">
      {options.map((opt) => (
        <button
          key={opt.id}
          onClick={() => onChange(opt.id)}
          className={cn(
            "px-2.5 py-1 rounded-full text-[10px] font-medium transition-all",
            value === opt.id
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};

const JourneyTimeline: React.FC<{
  items: MobileTimelineItem[];
  onEventClick: (href: string) => void;
}> = ({ items, onEventClick }) => {
  if (items.length === 0) {
    return (
      <Card className="border-border/60">
        <CardContent className="p-6 text-center">
          <p className="text-xs text-muted-foreground">
            No events match this filter.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="relative pl-8">
      <div className="absolute left-3 top-2 bottom-2 w-0.5 bg-gradient-to-b from-scoring-excellent via-category-skin to-muted" />
      {items.map((item, idx) => (
        <TimelineItem
          key={item.id}
          item={item}
          index={idx}
          onClick={item.href ? () => onEventClick(item.href!) : undefined}
        />
      ))}
    </div>
  );
};

const eventVisuals: Record<
  MobileEventKind,
  { dotBg: string; dotIcon: React.ReactNode; eyebrowColor: string; cardClass?: string }
> = {
  scan: {
    dotBg: "bg-category-cosmetic",
    dotIcon: <Scan className="h-3 w-3 text-white" />,
    eyebrowColor: "text-category-cosmetic",
  },
  skin: {
    dotBg: "bg-category-skin",
    dotIcon: <Sparkles className="h-3 w-3 text-white" />,
    eyebrowColor: "text-category-skin",
  },
  hair: {
    dotBg: "bg-category-hair",
    dotIcon: <Wind className="h-3 w-3 text-white" />,
    eyebrowColor: "text-category-hair",
  },
  visit: {
    dotBg: "bg-category-medicine",
    dotIcon: <UserIcon className="h-3 w-3 text-white" />,
    eyebrowColor: "text-category-medicine",
  },
  milestone: {
    dotBg: "bg-scoring-average",
    dotIcon: <Trophy className="h-3 w-3 text-white" />,
    eyebrowColor: "text-scoring-average",
    cardClass: "bg-scoring-average/10 border-scoring-average/30",
  },
  prescription: {
    dotBg: "bg-category-medicine",
    dotIcon: <CheckCircle2 className="h-3 w-3 text-white" />,
    eyebrowColor: "text-category-medicine",
  },
};

const TimelineItem: React.FC<{
  item: MobileTimelineItem;
  index: number;
  onClick?: () => void;
}> = ({ item, index, onClick }) => {
  const visuals = eventVisuals[item.kind];
  const eyebrow = formatDistanceToNow(new Date(item.date), { addSuffix: true });

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04, duration: 0.25 }}
      className="relative mb-3 last:mb-0"
    >
      <div
        className={cn(
          "absolute -left-7 top-1 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-background shadow",
          visuals.dotBg,
        )}
      >
        {visuals.dotIcon}
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn(
          "w-full text-left bg-card border border-border/60 rounded-2xl p-3 shadow-sm transition-all",
          onClick && "active:scale-[0.98] hover:border-border",
          !onClick && "cursor-default",
          visuals.cardClass,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "text-[10px] font-semibold uppercase tracking-wider",
              visuals.eyebrowColor,
            )}
          >
            {eyebrow}
          </span>
          {item.score != null && (
            <span
              className={cn(
                "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
                "bg-muted",
                getScoringTextColor(item.score),
              )}
            >
              Score {item.score}
            </span>
          )}
        </div>
        <p className="text-sm font-semibold text-foreground mt-1">
          {item.title}
        </p>
        {item.subtitle && (
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {item.subtitle}
          </p>
        )}
      </button>
    </motion.div>
  );
};

/* ============================================================ */
/* Shared empty state                                            */
/* ============================================================ */

const EmptyJourneyCard: React.FC<{ onSkin: () => void; onHair: () => void }> = ({
  onSkin,
  onHair,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: 0.6 }}
  >
    <Card className="border-none shadow-md bg-gradient-to-br from-primary/5 to-secondary/5">
      <CardContent className="p-6 text-center">
        <Sparkles className="h-12 w-12 text-primary/30 mx-auto mb-3" />
        <h3 className="text-lg font-semibold text-foreground mb-2">
          Start Your Health Journey
        </h3>
        <p className="text-sm text-muted-foreground mb-5 max-w-md mx-auto">
          Complete your first skin or hair analysis to begin tracking your health
          progress.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="sm" onClick={onSkin}>
            <Sparkles className="h-4 w-4 mr-2" />
            Skin Analysis
          </Button>
          <Button variant="outline" size="sm" onClick={onHair}>
            <Wind className="h-4 w-4 mr-2" />
            Hair Analysis
          </Button>
        </div>
      </CardContent>
    </Card>
  </motion.div>
);

export default PatientJourneyDashboard;
