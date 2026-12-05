import { useFamily } from '@/consumer/context/FamilyContext';
import { PushOptInCard } from '@/components/notifications/PushOptInCard';
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useDashboardData } from "@/hooks/useDashboardData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Search, Plus, RefreshCw, Calendar, Sparkles, BarChart3, ArrowRight, TrendingUp, Zap, Loader2, Camera, FileText, Info, Leaf, Wind, Pill, Palette, Sun, Flame, Utensils, Users, Package, Scale } from "lucide-react";
import { BentoTile } from "@/consumer/components/dashboard/BentoTile";
import { ScoreTile } from "@/consumer/components/dashboard/ScoreTile";
import { HeroWellnessTile } from "@/consumer/components/dashboard/HeroWellnessTile";
import { MyDayCard } from "@/consumer/components/dashboard/MyDayCard";
import { RecentActivityStrip, type Activity } from "@/consumer/components/dashboard/RecentActivityStrip";
import { QuietInsightsList } from "@/consumer/components/dashboard/QuietInsightsList";
import { WeatherUVTile } from "@/consumer/components/dashboard/WeatherUVTile";
import { useWeatherData, type WeatherData } from "@/hooks/useWeatherData";

/**
 * Build a dynamic, single-line "Today's tip" from current UV + weather conditions.
 * Personalizes with skin type when available; falls back to the condition-aware
 * tip already produced by the weather hook, then to a generic line during load.
 */
const buildDynamicWeatherTip = (
  weather: WeatherData | null | undefined,
  skinType?: string | null,
): string => {
  if (!weather) {
    return skinType
      ? `Your ${String(skinType).toLowerCase()} skin loves gentle, fragrance-free routines. Double-cleanse tonight.`
      : "Hydrate consistently and aim for 7–8 hours of sleep — the simplest routine that compounds.";
  }

  const { uvIndex, humidity, aqi, temperature, weatherCondition, skincareAdvice } = weather;
  const skin = skinType ? String(skinType).toLowerCase() : null;
  const cond = (weatherCondition || "").toLowerCase();
  const skinPrefix = skin ? `Your ${skin} skin: ` : "";

  // Priority 1 — UV (highest health impact)
  if (uvIndex >= 8) {
    return `${skinPrefix}UV is very high (${uvIndex}). Apply SPF 50+, reapply every 2 hours, and avoid sun 10 AM–4 PM.`;
  }
  if (uvIndex >= 6) {
    return `${skinPrefix}UV is high (${uvIndex}). SPF 30+ before stepping out, and seek shade at midday.`;
  }

  // Priority 2 — Air quality
  if (aqi >= 4) {
    return `${skinPrefix}Air quality is poor (AQI ${aqi}). Double-cleanse tonight and add a vitamin-C serum to fight pollution.`;
  }

  // Priority 3 — Humidity extremes
  if (humidity <= 35) {
    return `${skinPrefix}Humidity is low (${humidity}%). Layer a hydrating serum under your moisturizer and sip water often.`;
  }
  if (humidity >= 75) {
    return `${skinPrefix}Humidity is high (${humidity}%). Switch to a lightweight gel moisturizer and blot, don't rub.`;
  }

  // Priority 4 — Condition / temperature flavor
  if (cond.includes("rain")) {
    return `${skinPrefix}Rainy day — keep SPF on (UV passes through clouds) and carry a barrier balm for wind-chapped skin.`;
  }
  if (cond.includes("cloud")) {
    return `${skinPrefix}Cloudy with UV ${uvIndex}. Up to 80% of UV still gets through — don't skip sunscreen.`;
  }
  if (temperature >= 32) {
    return `${skinPrefix}It's ${Math.round(temperature)}°C outside. Cool down with a hydrating mist and reapply SPF after sweating.`;
  }
  if (temperature <= 12) {
    return `${skinPrefix}Cold day (${Math.round(temperature)}°C). Strengthen your barrier with ceramides and a richer night cream.`;
  }

  // Final fallback — use the hook's condition-aware tip
  return `${skinPrefix}${skincareAdvice?.tip || "Hydrate, moisturize, and reapply SPF — the trio that compounds."}`;
};
import { useNavigate } from "react-router-dom";
import { motion, type Variants } from "framer-motion";
import { useCrossAnalysisInsights } from "@/hooks/useCrossAnalysisInsights";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

import { useMobileDetection } from "@/hooks/useMobileDetection";
import { CompactAnalysisGrid } from "@/components/dashboard/CompactAnalysisGrid";
import { CrossAnalysisInsights } from "@/components/dashboard/CrossAnalysisInsights";

import { HealthScoreSummary } from "@/components/dashboard/HealthScoreSummary";
import { DashboardLoading } from "@/components/dashboard/DashboardLoading";
import { getTimelineEvents, getEmptyState } from "@/components/dashboard/dashboardUtils";
import { toast as sonnerToast } from "sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { EmptyStateCard } from "@/components/dashboard/EmptyStateCard";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { MobileHealthOverview } from "@/components/dashboard/MobileHealthOverview";
import { AISkinProfile } from "@/components/dashboard/AISkinProfile";
import { AIHairProfile } from "@/components/dashboard/AIHairProfile";
import { SEOHead } from "@/components/seo/SEOHead";
import { MedicalEntitySchema } from "@/components/seo/MedicalEntitySchema";
import { QuickCompatibilityCheck } from "@/components/dashboard/QuickCompatibilityCheck";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { MobileEmptyState, MobileSectionHeader } from "@/components/ui/mobile-card";
import { MobileGreeting } from "@/components/mobile/MobileGreeting";
import { FloatingActionButton } from "@/components/mobile/FloatingActionButton";
import { HealthScoreDashboard } from "@/components/mobile/HealthScoreRing";
import { RecentActivityCard } from "@/components/mobile/RecentActivityCard";

import { DailyHealthTip } from "@/components/dashboard/DailyHealthTip";
import { WeeklyHealthSummary } from "@/components/dashboard/WeeklyHealthSummary";
import { ProgressStreak } from "@/components/dashboard/ProgressStreak";
import { SmartReminders } from "@/components/dashboard/SmartReminders";
import { WeatherBanner } from "@/components/dashboard/WeatherBanner";
import { SubscribeBanner } from "@/consumer/components/dashboard/SubscribeBanner";

const Dashboard = () => {
  const { user } = useAuth();
  const { activePatientId } = useFamily();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const { data: dashboardData, isLoading } = useDashboardData(activePatientId || user?.id);

  const { data: weatherData } = useWeatherData();
  
  const {
    insights,
    isLoading: insightsLoading,
    isGenerating,
    generateFirstTimeInsights,
    source,
    refetch
  } = useCrossAnalysisInsights();
  
  const userProfile = dashboardData?.profile;
  const skinAnalyses = dashboardData?.skinAnalyses || [];
  const hairAnalyses = dashboardData?.hairAnalyses || [];
  const medicineScans = dashboardData?.medicineScans || [];
  const cosmeticScans = dashboardData?.cosmeticScans || [];
  
  const recentAnalyses = {
    medicine: medicineScans,
    cosmetic: cosmeticScans,
    skin: skinAnalyses,
    hair: hairAnalyses
  };
  
  const insightsEmptyState = getEmptyState('insights', 'overview');
  const username = userProfile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.user_metadata?.display_name || (user?.email ? user.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : 'User');
  const hasAnyData = skinAnalyses && skinAnalyses.length > 0 || hairAnalyses && hairAnalyses.length > 0 || medicineScans && medicineScans.length > 0 || cosmeticScans && cosmeticScans.length > 0;
  const handleGenerateData = async () => {
    if (!user) return;
    toast({
      title: "Generating Sample Data",
      description: "Creating your initial health profile and sample analyses...",
      duration: 3000
    });
    if (generateFirstTimeInsights) {
      await generateFirstTimeInsights();
    }
    toast({
      title: "Sample Data Generated",
      description: "Your dashboard has been populated with initial health data.",
      duration: 5000
    });
    await refetch();
  };
  const handleRegenerateInsights = () => {
    sonnerToast.promise(new Promise(resolve => {
      if (generateFirstTimeInsights) {
        generateFirstTimeInsights();
      } else {
        refetch();
      }
      setTimeout(() => resolve("Insights regenerated!"), 300);
    }), {
      loading: 'Regenerating holistic insights...',
      success: 'Holistic health insights updated!',
      error: 'Failed to regenerate insights'
    });
  };
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { when: "beforeChildren", staggerChildren: 0.08 }
    }
  };
  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
  };
  const { isMobile } = useMobileDetection();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const formattedName = username.split(' ')[0].charAt(0).toUpperCase() + username.split(' ')[0].slice(1).toLowerCase();

  if (isMobile) {
    if (isLoading) {
      return <MobilePageTemplate loading={true}><div /></MobilePageTemplate>;
    }

    const recentActivities = [
      ...medicineScans.slice(0, 2).map(scan => ({
        id: scan.id,
        type: 'medicine' as const,
        title: 'Medicine Analysis',
        score: scan.reports?.[0]?.safety_score,
        date: scan.created_at,
        path: `/medicine-analysis/${scan.reports?.[0]?.id ?? scan.id}`
      })),
      ...cosmeticScans.slice(0, 2).map(scan => ({
        id: scan.id,
        type: 'cosmetic' as const,
        title: 'Cosmetic Analysis',
        score: scan.reports?.[0]?.safety_score,
        date: scan.created_at,
        path: `/cosmetic-analysis/${scan.reports?.[0]?.id ?? scan.id}`
      })),
      ...skinAnalyses.slice(0, 1).map(analysis => ({
        id: analysis.id,
        type: 'skin' as const,
        title: 'Skin Analysis',
        score: analysis.overall_health_score,
        date: analysis.created_at,
        path: `/skin-analysis/${analysis.id}`
      })),
      ...hairAnalyses.slice(0, 1).map(analysis => ({
        id: analysis.id,
        type: 'hair' as const,
        title: 'Hair Analysis',
        score: analysis.overall_health_score,
        date: analysis.created_at,
        path: `/hair-analysis/${analysis.id}`
      }))
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const healthScores = [];
    if (skinAnalyses[0]?.overall_health_score) {
      healthScores.push({ score: skinAnalyses[0].overall_health_score, label: 'Skin', sublabel: 'Health' });
    }
    if (hairAnalyses[0]?.overall_health_score) {
      healthScores.push({ score: hairAnalyses[0].overall_health_score, label: 'Hair', sublabel: 'Health' });
    }
    if (medicineScans[0]?.reports?.[0]?.safety_score) {
      healthScores.push({ score: medicineScans[0].reports[0].safety_score, label: 'Medicine', sublabel: 'Safety' });
    }
    if (cosmeticScans[0]?.reports?.[0]?.safety_score) {
      healthScores.push({ score: cosmeticScans[0].reports[0].safety_score, label: 'Cosmetic', sublabel: 'Safety' });
    }

    const skinType = skinAnalyses[0]?.skin_type;
    const latestSkinDate = skinAnalyses[0]?.created_at ? new Date(skinAnalyses[0].created_at) : undefined;
    const latestHairDate = hairAnalyses[0]?.created_at ? new Date(hairAnalyses[0].created_at) : undefined;

    return (
      <>
        <MobilePageTemplate>
          <MobileGreeting name={username} />

          {hasAnyData ? (
            <>
              {healthScores.length > 0 && (
                <HealthScoreDashboard scores={healthScores} />
              )}

              <div className="space-y-3">
                <WeatherBanner />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => navigate('/diet/scan?mode=meal')}
                    className="flex items-center gap-2 rounded-xl border border-scoring-excellent/30 bg-scoring-excellent/5 px-3 py-2.5 text-left"
                  >
                    <span className="w-8 h-8 rounded-lg bg-scoring-excellent/15 text-scoring-excellent flex items-center justify-center">
                      <Utensils className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">Scan meal</span>
                  </button>
                  <button
                    onClick={() => navigate('/diet/scan?mode=label')}
                    className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-left"
                  >
                    <span className="w-8 h-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">Scan label</span>
                  </button>
                </div>
                <MyDayCard uid={activePatientId || user?.id} />
                <SubscribeBanner variant="mobile" />
                <PushOptInCard />

                <QuickCompatibilityCheck />
                <DailyHealthTip
                  skinType={skinType}
                  skinScore={skinAnalyses[0]?.overall_health_score}
                  hairScore={hairAnalyses[0]?.overall_health_score}
                />
                <ProgressStreak
                  skinAnalyses={skinAnalyses}
                  hairAnalyses={hairAnalyses}
                  medicineScans={medicineScans}
                  cosmeticScans={cosmeticScans}
                />
              </div>

              <WeeklyHealthSummary
                skinAnalyses={skinAnalyses}
                hairAnalyses={hairAnalyses}
                medicineScans={medicineScans}
                cosmeticScans={cosmeticScans}
              />

              {recentActivities.length > 0 && (
                <RecentActivityCard activities={recentActivities} />
              )}

              <SmartReminders
                lastSkinAnalysis={latestSkinDate}
                lastHairAnalysis={latestHairDate}
                medicineCount={medicineScans.length}
                cosmeticCount={cosmeticScans.length}
              />

              <MobileHealthOverview
                insights={insights || []}
                isInsightsLoading={insightsLoading}
                isGenerating={isGenerating}
                onRegenerate={handleRegenerateInsights}
              />

              <MobileSectionHeader title="Your Profiles" />

              <AISkinProfile
                skinAnalyses={skinAnalyses || []}
                isLoading={isLoading}
              />

              <AIHairProfile
                hairAnalyses={hairAnalyses || []}
                isLoading={isLoading}
              />
            </>
          ) : (
            <div className="space-y-5 pb-6">
              {/* Hero */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-foreground via-foreground to-foreground/90 p-6 text-background shadow-xl"
              >
                <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-scoring-excellent/30 blur-3xl" />
                <div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-category-cosmetic/20 blur-3xl" />
                <div className="relative">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-background/15 backdrop-blur px-3 py-1 text-[11px] font-medium">
                    <Sparkles className="h-3 w-3" />
                    Welcome to Medikno
                  </div>
                  <h2 className="mt-4 text-2xl font-bold leading-tight">
                    Hi {formattedName.split(' ')[0]}, your<br />health story starts here.
                  </h2>
                  <p className="mt-2 text-sm text-background/75">
                    Scan, analyze and unlock personalized insights in under a minute.
                  </p>
                  <Button
                    onClick={() => navigate('/scan')}
                    className="mt-5 w-full rounded-xl h-12 bg-background text-foreground hover:bg-background/90 font-semibold shadow-lg"
                    size="lg"
                  >
                    <Camera className="mr-2 h-5 w-5" />
                    Start your first scan
                  </Button>
                </div>
              </motion.div>

              {/* What you can do */}
              <div>
                <h3 className="px-1 text-sm font-semibold text-foreground/90">What you can do</h3>
                <p className="px-1 text-xs text-muted-foreground">Pick any to begin — we'll guide you.</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {[
                    { icon: Palette, label: 'Skin Analysis', desc: 'AI skin scan', iconBg: 'bg-category-skin-light', iconColor: 'text-category-skin', path: '/scan?mode=skin' },
                    { icon: Leaf, label: 'Hair Health', desc: 'Scalp & strength', iconBg: 'bg-category-hair-light', iconColor: 'text-category-hair', path: '/scan?mode=hair' },
                    { icon: Pill, label: 'Medicine', desc: 'Safety check', iconBg: 'bg-category-medicine-light', iconColor: 'text-category-medicine', path: '/scan?mode=medicine' },
                    { icon: Sparkles, label: 'Cosmetic', desc: 'Ingredient scan', iconBg: 'bg-category-cosmetic-light', iconColor: 'text-category-cosmetic', path: '/scan?mode=cosmetic' },
                  ].map((item, i) => (
                    <motion.button
                      key={item.label}
                      onClick={() => navigate(item.path)}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.1 + i * 0.06 }}
                      className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
                    >
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.iconBg} ${item.iconColor}`}>
                        <item.icon className="h-5 w-5" />
                      </span>
                      <div className="mt-3 text-sm font-semibold text-foreground">{item.label}</div>
                      <div className="text-[11px] text-muted-foreground">{item.desc}</div>
                      <ArrowRight className="absolute right-3 top-3 h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Why scan */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.35 }}
                className="rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-scoring-excellent/10 text-scoring-excellent">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-semibold">Why your first scan matters</h3>
                </div>
                <ul className="mt-3 space-y-2.5">
                  {[
                    'Get a personalized health baseline in seconds',
                    'Receive daily AI tips tailored to your skin & hair',
                    'Track progress with weekly summaries and streaks',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5 text-[13px] text-foreground/80">
                      <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-scoring-excellent" />
                      {line}
                    </li>
                  ))}
                </ul>
              </motion.div>

              {/* Trust strip */}
              <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Zap className="h-3 w-3" /> Instant results</span>
                <span className="h-3 w-px bg-border" />
                <span className="inline-flex items-center gap-1"><Info className="h-3 w-3" /> 100% private</span>
              </div>
            </div>
          )}
        </MobilePageTemplate>

        <FloatingActionButton />
      </>
    );
  }

  // ---------- DESKTOP: Single-screen Bento layout ----------
  const overallScore = (() => {
    const parts = [
      skinAnalyses[0]?.overall_health_score,
      hairAnalyses[0]?.overall_health_score,
      medicineScans[0]?.reports?.[0]?.safety_score,
      cosmeticScans[0]?.reports?.[0]?.safety_score,
    ].filter((v): v is number => typeof v === "number" && v > 0);
    if (!parts.length) return 0;
    return parts.reduce((a, b) => a + b, 0) / parts.length;
  })();

  const recentActivities: Activity[] = [
    ...medicineScans.slice(0, 3).map((scan) => ({
      id: scan.id,
      type: "medicine" as const,
      title: "Medicine analysis",
      score: scan.reports?.[0]?.safety_score,
      date: scan.created_at,
      path: `/medicine-analysis/${scan.reports?.[0]?.id ?? scan.id}`,
    })),
    ...cosmeticScans.slice(0, 3).map((scan) => ({
      id: scan.id,
      type: "cosmetic" as const,
      title: "Cosmetic analysis",
      score: scan.reports?.[0]?.safety_score,
      date: scan.created_at,
      path: `/cosmetic-analysis/${scan.reports?.[0]?.id ?? scan.id}`,
    })),
    ...skinAnalyses.slice(0, 2).map((a) => ({
      id: a.id,
      type: "skin" as const,
      title: "Skin analysis",
      score: a.overall_health_score,
      date: a.created_at,
      path: `/skin-analysis/${a.id}`,
    })),
    ...hairAnalyses.slice(0, 2).map((a) => ({
      id: a.id,
      type: "hair" as const,
      title: "Hair analysis",
      score: a.overall_health_score,
      date: a.created_at,
      path: `/hair-analysis/${a.id}`,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6);

  const streakDays = (() => {
    const dates = new Set<string>();
    [...skinAnalyses, ...hairAnalyses, ...medicineScans, ...cosmeticScans].forEach((x: any) => {
      if (x?.created_at) dates.add(new Date(x.created_at).toDateString());
    });
    let count = 0;
    const day = new Date();
    while (dates.has(day.toDateString())) {
      count += 1;
      day.setDate(day.getDate() - 1);
    }
    return count;
  })();

  const skinScore = skinAnalyses[0]?.overall_health_score || 0;
  const hairScore = hairAnalyses[0]?.overall_health_score || 0;
  const medicineScore = medicineScans[0]?.reports?.[0]?.safety_score || 0;
  const cosmeticScore = cosmeticScans[0]?.reports?.[0]?.safety_score || 0;

  return (
    <>
      <SEOHead
        title="Dashboard - Personal Health Analytics | Medikno"
        description="View your personalized health dashboard with AI insights, medicine analysis, skin & hair reports, and comprehensive health tracking. Your complete health overview."
        keywords={[
          "health dashboard", "personal health analytics", "AI health insights", "medicine tracking",
          "skin analysis dashboard", "hair health tracking", "health reports", "wellness dashboard",
        ]}
        canonicalUrl="/dashboard"
        noIndex={true}
      />
      <MedicalEntitySchema
        type="MedicalWebPage"
        name="Personal Health Dashboard"
        description="Personalized health analytics and AI-powered insights dashboard"
        audience="Patient"
      />

      <div className="w-full bg-gradient-to-br from-category-skin-light/40 via-background to-category-hair-light/30">
        <motion.div
          className="container mx-auto px-4 pb-6 pt-3 max-w-[1400px]"
          initial="hidden"
          animate="visible"
          variants={containerVariants}
        >
          {isLoading ? (
            <DashboardLoading />
          ) : hasAnyData ? (
            <>
            <WeatherBanner />
            <SubscribeBanner variant="desktop" />
            <PushOptInCard />
            <motion.div className="grid grid-cols-12 gap-2.5" variants={containerVariants}>
              {/* LEFT COLUMN — main content */}
              <motion.div className="col-span-12 lg:col-span-8 space-y-2.5" variants={itemVariants}>
                <HeroWellnessTile
                  dense
                  greeting={getGreeting()}
                  name={formattedName}
                  overallScore={overallScore}
                  trendText="Your wellness snapshot, refreshed today."
                  onPrimary={() => navigate("/scan")}
                  onSecondary={() => navigate("/reports")}
                />

                <MyDayCard uid={activePatientId || user?.id} />

                {/* Quick "Scan a meal" pill under hero */}
                <button
                  onClick={() => navigate("/diet/scan?mode=meal")}
                  className="w-full flex items-center justify-between rounded-xl border border-scoring-excellent/30 bg-scoring-excellent/5 hover:bg-scoring-excellent/10 px-3 py-2 transition-colors"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span className="w-7 h-7 rounded-lg bg-scoring-excellent/15 text-scoring-excellent flex items-center justify-center">
                      <Utensils className="w-4 h-4" />
                    </span>
                    Scan a meal or nutrition label
                  </span>
                  <ArrowRight className="w-4 h-4 text-scoring-excellent" />
                </button>

                {/* Compact score pills */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <ScoreTile
                    variant="compact"
                    tone="skin"
                    label="Skin"
                    icon={Leaf}
                    score={skinScore}
                    onClick={
                      skinAnalyses[0]
                        ? () => navigate(`/skin-analysis/${skinAnalyses[0].id}`)
                        : () => navigate("/scan")
                    }
                  />
                  <ScoreTile
                    variant="compact"
                    tone="hair"
                    label="Hair"
                    icon={Wind}
                    score={hairScore}
                    onClick={
                      hairAnalyses[0]
                        ? () => navigate(`/hair-analysis/${hairAnalyses[0].id}`)
                        : () => navigate("/scan")
                    }
                  />
                  <ScoreTile
                    variant="compact"
                    tone="medicine"
                    label="Medicine"
                    icon={Pill}
                    score={medicineScore}
                    onClick={
                      medicineScans[0]
                        ? () => navigate(`/medicine-analysis/${medicineScans[0].reports?.[0]?.id ?? medicineScans[0].id}`)
                        : () => navigate("/scan")
                    }
                  />
                  <ScoreTile
                    variant="compact"
                    tone="cosmetic"
                    label="Cosmetic"
                    icon={Palette}
                    score={cosmeticScore}
                    onClick={
                      cosmeticScans[0]
                        ? () => navigate(`/cosmetic-analysis/${cosmeticScans[0].reports?.[0]?.id ?? cosmeticScans[0].id}`)
                        : () => navigate("/scan")
                    }
                  />
                  <ScoreTile
                    variant="compact"
                    tone="diet"
                    label="Diet"
                    icon={Utensils}
                    score={null}
                    onClick={() => navigate("/diet")}
                  />
                </div>

                {/* Quick Compatibility Check */}
                <BentoTile tone="white" padded={false} className="overflow-hidden">
                  <QuickCompatibilityCheck />
                </BentoTile>

                {/* Weekly summary + Reminders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <BentoTile tone="white" padded={false} className="overflow-hidden">
                    <WeeklyHealthSummary
                      compact
                      skinAnalyses={skinAnalyses}
                      hairAnalyses={hairAnalyses}
                      medicineScans={medicineScans}
                      cosmeticScans={cosmeticScans}
                    />
                  </BentoTile>
                  <BentoTile tone="white" padded={false} className="overflow-hidden">
                    <SmartReminders
                      compact
                      lastSkinAnalysis={skinAnalyses[0]?.created_at ? new Date(skinAnalyses[0].created_at) : undefined}
                      lastHairAnalysis={hairAnalyses[0]?.created_at ? new Date(hairAnalyses[0].created_at) : undefined}
                      medicineCount={medicineScans.length}
                      cosmeticCount={cosmeticScans.length}
                    />
                  </BentoTile>
                </div>

                {/* Care shortcuts */}
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { icon: Users, label: 'Family profiles', desc: 'Add & switch members', path: '/family' },
                    { icon: Package, label: 'Treatment plans', desc: 'Sessions left', path: '/treatment-plans' },
                  ].map(item => (
                    <button
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      className="rounded-2xl border border-border bg-card p-3 text-left transition-all active:scale-[0.98] hover:shadow-md min-h-[84px]"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <div className="mt-2 text-sm font-semibold text-foreground leading-tight">{item.label}</div>
                      <div className="text-[11px] text-muted-foreground">{item.desc}</div>
                    </button>
                  ))}
                </div>

                {/* Recent activity (single instance) */}
                <RecentActivityStrip activities={recentActivities} />
              </motion.div>

              {/* RIGHT RAIL */}
              <motion.div className="col-span-12 lg:col-span-4 space-y-2.5" variants={itemVariants}>
                <WeatherUVTile compact />

                {/* Streak chip */}
                <BentoTile tone="streak" className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-wellness-streak-fg/15 flex items-center justify-center">
                      <Flame className="w-4 h-4 text-wellness-streak-fg" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest font-bold opacity-80">
                        Streak
                      </div>
                      <div className="text-xl font-bold leading-none mt-0.5">
                        {streakDays || 0}
                        <span className="text-xs font-medium ml-1 opacity-80">days</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] opacity-80 text-right max-w-[100px]">
                    {streakDays > 0 ? "Keep going" : "Scan today to start"}
                  </div>
                </BentoTile>

                {/* AI insights — compact, top 3 */}
                <BentoTile tone="white" padded={false} className="overflow-hidden">
                  <QuietInsightsList
                    dense
                    maxVisible={3}
                    insights={insights || []}
                    isLoading={insightsLoading}
                    isGenerating={isGenerating}
                    onRegenerate={handleRegenerateInsights}
                    onGenerate={handleGenerateData}
                    source={source}
                  />
                </BentoTile>

                {/* Today's tip — single line */}
                <BentoTile tone="white" className="p-2.5">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-category-skin" />
                    Today's tip
                  </div>
                  <p className="text-[11px] text-foreground leading-snug line-clamp-2">
                    {buildDynamicWeatherTip(weatherData, skinAnalyses[0]?.skin_type)}
                  </p>
                </BentoTile>
              </motion.div>
            </motion.div>
            </>
          ) : (
            <motion.div variants={itemVariants} className="max-w-3xl mx-auto">
              <BentoTile tone="hero" className="min-h-[420px] flex flex-col justify-center items-center text-center p-12">
                <div className="pointer-events-none absolute -top-20 -right-10 w-72 h-72 rounded-full bg-white/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -left-10 w-72 h-72 rounded-full bg-category-hair/30 blur-3xl" />
                <div className="relative">
                  <div className="w-16 h-16 rounded-3xl bg-white/15 backdrop-blur flex items-center justify-center mx-auto mb-6">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <h2 className="text-white text-4xl font-bold mb-3">Start your health journey</h2>
                  <p className="text-emerald-100/80 text-lg max-w-lg mx-auto mb-8">
                    Your first scan unlocks personalized insights, AI recommendations, and progress tracking.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Button
                      onClick={() => navigate("/scan")}
                      size="lg"
                      className="bg-white text-neutral-900 hover:bg-white/90 rounded-2xl px-6 font-semibold group"
                    >
                      <Search className="mr-2 h-4 w-4" />
                      Start your first analysis
                      <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                    </Button>
                    <Button
                      onClick={handleGenerateData}
                      size="lg"
                      variant="outline"
                      disabled={isGenerating}
                      className="bg-white/10 backdrop-blur text-white border-white/20 hover:bg-white/20 hover:text-white rounded-2xl px-6 font-semibold"
                    >
                      {isGenerating ? (
                        <><RefreshCw className="mr-2 h-4 w-4 animate-spin" />Generating…</>
                      ) : (
                        <><RefreshCw className="mr-2 h-4 w-4" />Try sample data</>
                      )}
                    </Button>
                  </div>
                </div>
              </BentoTile>
            </motion.div>
          )}
        </motion.div>
      </div>
    </>
  );
};
export default Dashboard;
