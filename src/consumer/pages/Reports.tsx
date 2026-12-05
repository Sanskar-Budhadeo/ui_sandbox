import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useFamily } from '@/consumer/context/FamilyContext';
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion, AnimatePresence } from "framer-motion";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { ReportCard } from "@/components/reports/ReportCard";
import { Search, FileText, Scan, Loader2, BarChart3, Star, TrendingUp, LayoutGrid, List, Plus, ChevronRight, ArrowUpDown, X } from "lucide-react";
import { getScoringTextColor, getScoringLabel } from "@/components/ui/scoring-colors";
import { format, isToday, isThisWeek } from "date-fns";
import { toast } from "sonner";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from "@/components/ui/pagination";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { MobileCard, MobileEmptyState, MobileSectionHeader } from "@/components/ui/mobile-card";
import { PullToRefresh } from "@/components/mobile/PullToRefresh";
import { QuickStatsBar } from "@/components/mobile/QuickStatsBar";
import { CategoryPillSelector } from "@/components/mobile/CategoryPillSelector";
import { AnimatedListItem } from "@/components/mobile/AnimatedListItem";
import { cn } from "@/lib/utils";

type SortKey = "newest" | "oldest" | "score-desc" | "score-asc" | "name-asc" | "name-desc";
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "score-desc", label: "Highest score" },
  { value: "score-asc", label: "Lowest score" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "name-desc", label: "Name Z–A" },
];

type RangeKey = "week" | "month" | "3m" | "all";
const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "3m", label: "3 months" },
  { value: "all", label: "All time" },
];
const rangeSince = (r: RangeKey): string | null => {
  const days = r === "week" ? 7 : r === "month" ? 30 : r === "3m" ? 90 : 0;
  return days ? new Date(Date.now() - days * 86400000).toISOString() : null;
};

type ReportItem = {
  id: string;
  type: "product" | "analysis";
  category: string;
  name: string;
  imageUrl: string | null;
  createdAt: string;
  score: number;
  reportId: string | undefined;
};

const Reports = () => {
  const { user: authUser } = useAuth();
  const { activePatientId, activeMember } = useFamily();
  const user = authUser ? { ...authUser, id: activePatientId || authUser.id } : authUser;
  const navigate = useNavigate();
  const { isMobile } = useMobileDetection();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const reportsPerPage = 20;
  const [desktopViewMode, setDesktopViewMode] = useState<"grid" | "list">(() => {
    if (typeof window === "undefined") return "grid";
    const saved = window.localStorage.getItem("reports.desktopViewMode");
    return saved === "list" ? "list" : "grid";
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("reports.desktopViewMode", desktopViewMode);
    }
  }, [desktopViewMode]);

  // Sort preference — shared across Grid and List view
  const [sortBy, setSortBy] = useState<SortKey>(() => {
    if (typeof window === "undefined") return "newest";
    const saved = window.localStorage.getItem("reports.sortBy") as SortKey | null;
    return SORT_OPTIONS.some(o => o.value === saved) ? (saved as SortKey) : "newest";
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("reports.sortBy", sortBy);
    }
  }, [sortBy]);

  const hasActiveFilters = searchTerm.trim().length > 0 || selectedCategory !== "all";
  const clearFilters = useCallback(() => {
    setSearchTerm("");
    setSelectedCategory("all");
  }, []);
  
  // Mobile infinite scroll state
  const [mobileDisplayCount, setMobileDisplayCount] = useState(10);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const observerTarget = useRef<HTMLDivElement>(null);
  const mobileReportsPerLoad = 10;

  const [range, setRange] = useState<RangeKey>(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("reports.range") : null;
    return RANGE_OPTIONS.some(o => o.value === saved) ? (saved as RangeKey) : "week";
  });
  useEffect(() => { window.localStorage.setItem("reports.range", range); }, [range]);

  const {
    data: reports,
    isLoading,
    isFetching,
    error,
    refetch
  } = useQuery({
    queryKey: ["user-reports", user?.id, range],
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (!user?.id) return [];
      const since = rangeSince(range);
      const LIMIT = range === "all" ? 200 : 100;
      const withSince = <T,>(q: T): T => (since ? (q as any).gte("created_at", since) : q);

      // Round 1: all independent sources in parallel
      const [scansRes, hairRes, skinRes, dietMealsRes, dietLabelsRes] = await Promise.all([
        withSince(supabase
          .from("scans")
          .select(`id, product_name, product_category, image_url, created_at,
            reports!inner(id, safety_score, authenticity_score, usage_complexity_score)`)
          .eq("user_id", user.id)
          .neq("product_category", "skin")
          .neq("product_category", "hair"))
          .order("created_at", { ascending: false })
          .limit(LIMIT),
        withSince(supabase
          .from("hair_analysis")
          .select("id, created_at, overall_health_score, hair_type, scan_id")
          .eq("user_id", user.id))
          .order("created_at", { ascending: false })
          .limit(LIMIT),
        withSince(supabase
          .from("skin_analysis")
          .select("id, created_at, overall_health_score, skin_type")
          .eq("user_id", user.id)
          .eq("is_active", true))
          .order("created_at", { ascending: false })
          .limit(LIMIT),
        withSince(supabase
          .from("diet_meals")
          .select("id, name, photo_url, created_at, total_kcal, optimal_verdict")
          .eq("user_id", user.id))
          .order("created_at", { ascending: false })
          .limit(LIMIT),
        withSince(supabase
          .from("diet_label_scans")
          .select("id, product, brand, photo_url, created_at, health_score")
          .eq("user_id", user.id))
          .order("created_at", { ascending: false })
          .limit(LIMIT),
      ]);

      if (scansRes.error) throw scansRes.error;
      const scansData = scansRes.data as any[] | null;
      const hairAnalyses = hairRes.data as any[] | null;
      const skinAnalyses = skinRes.data as any[] | null;

      const skinAnalysisIds = (skinAnalyses || []).map(a => a.id);
      const hairScanIds = (hairAnalyses || []).filter(a => a.scan_id).map(a => a.scan_id as string);
      const hairWithoutScanId = (hairAnalyses || []).filter(a => !a.scan_id).map(a => a.id);

      // Round 2: scan links in parallel
      const [skinLinksRes, hairLinksRes] = await Promise.all([
        skinAnalysisIds.length
          ? supabase.from("analysis_scans").select("analysis_id, scan_id").eq("analysis_type", "skin").in("analysis_id", skinAnalysisIds)
          : Promise.resolve({ data: [] as any[] }),
        hairWithoutScanId.length
          ? supabase.from("analysis_scans").select("analysis_id, scan_id").eq("analysis_type", "hair").in("analysis_id", hairWithoutScanId)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      const skinAnalysisToScanMap: Record<string, string> = {};
      (skinLinksRes.data || []).forEach((l: any) => { skinAnalysisToScanMap[l.analysis_id] = l.scan_id; });
      const hairAnalysisToScanMap: Record<string, string> = {};
      (hairLinksRes.data || []).forEach((l: any) => { hairAnalysisToScanMap[l.analysis_id] = l.scan_id; });

      const allScanIds = [
        ...Object.values(skinAnalysisToScanMap),
        ...hairScanIds,
        ...Object.values(hairAnalysisToScanMap)
      ].filter(Boolean);

      // Round 3: images
      const scanIdToImageMap: Record<string, string | null> = {};
      if (allScanIds.length > 0) {
        const { data: scanImages } = await supabase.from("scans").select("id, image_url").in("id", allScanIds);
        (scanImages || []).forEach(scan => { scanIdToImageMap[scan.id] = scan.image_url; });
      }

      const verdictToScore = (v?: string | null) => {
        if (!v) return 0;
        const s = v.toLowerCase();
        if (s.includes("optimal") || s.includes("excellent")) return 90;
        if (s.includes("good") || s.includes("balanced")) return 75;
        if (s.includes("average") || s.includes("moderate")) return 60;
        if (s.includes("poor") || s.includes("excess")) return 40;
        return 50;
      };

      const allReports: ReportItem[] = [
        ...(scansData || []).map(scan => ({
          id: scan.id,
          type: "product" as const,
          category: scan.product_category.toLowerCase(),
          name: scan.product_name,
          imageUrl: scan.image_url,
          createdAt: scan.created_at,
          score: scan.reports[0]?.safety_score || 0,
          reportId: scan.reports[0]?.id
        })),
        ...(hairAnalyses || []).map(analysis => {
          // Use direct scan_id first, then fallback to analysis_scans lookup
          const scanId = analysis.scan_id || hairAnalysisToScanMap[analysis.id];
          return {
            id: analysis.id,
            type: "analysis" as const,
            category: "hair",
            name: "Hair Analysis",
            imageUrl: scanId ? scanIdToImageMap[scanId] || null : null,
            createdAt: analysis.created_at,
            score: analysis.overall_health_score || 0,
            reportId: analysis.id
          };
        }),
        ...(skinAnalyses || []).map(analysis => {
          const scanId = skinAnalysisToScanMap[analysis.id];
          return {
            id: analysis.id,
            type: "analysis" as const,
            category: "skin",
            name: "Skin Analysis",
            imageUrl: scanId ? scanIdToImageMap[scanId] || null : null,
            createdAt: analysis.created_at,
            score: analysis.overall_health_score || 0,
            reportId: analysis.id
          };
        }),
        ...(dietMealsRes.data || []).map(meal => ({
          id: meal.id,
          type: "analysis" as const,
          category: "diet",
          name: meal.name || "Meal",
          imageUrl: meal.photo_url,
          createdAt: meal.created_at,
          score: verdictToScore(meal.optimal_verdict),
          reportId: meal.id,
        })),
        ...(dietLabelsRes.data || []).map(label => ({
          id: label.id,
          type: "analysis" as const,
          category: "diet",
          name: label.brand ? `${label.brand} • ${label.product}` : (label.product || "Label Scan"),
          imageUrl: label.photo_url,
          createdAt: label.created_at,
          score: label.health_score || 0,
          reportId: label.id,
        })),
      ];

      const uniqueReports = allReports.filter((report, index, self) => 
        index === self.findIndex(r => r.id === report.id && r.type === report.type)
      );

      return uniqueReports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    enabled: !!user?.id
  });

  // Single source of truth for filtered + sorted reports — Grid and List both consume this.
  const filteredReports = useMemo(() => {
    const base = (reports || []).filter(report => {
      const matchesSearch = report.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === "all" || report.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
    const sorted = [...base];
    switch (sortBy) {
      case "oldest":
        sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
      case "score-desc":
        sorted.sort((a, b) => (b.score || 0) - (a.score || 0));
        break;
      case "score-asc":
        sorted.sort((a, b) => (a.score || 0) - (b.score || 0));
        break;
      case "name-asc":
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "name-desc":
        sorted.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "newest":
      default:
        sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
    }
    return sorted;
  }, [reports, searchTerm, selectedCategory, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
    setMobileDisplayCount(mobileReportsPerLoad);
  }, [searchTerm, selectedCategory, sortBy, range]);

  const rangeChips = (
    <div className="flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Date range">
      {RANGE_OPTIONS.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => setRange(o.value)}
          className={cn(
            "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            range === o.value
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-muted-foreground border-border hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
      {isFetching && !isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
    </div>
  );
  
  useEffect(() => {
    if (!isMobile) return;
    
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && mobileDisplayCount < filteredReports.length) {
          setMobileDisplayCount(prev => Math.min(prev + mobileReportsPerLoad, filteredReports.length));
        }
      },
      { rootMargin: "400px", threshold: 0 }
    );
    
    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }
    
    return () => observer.disconnect();
  }, [isMobile, isLoadingMore, mobileDisplayCount, filteredReports.length]);

  const totalPages = Math.ceil(filteredReports.length / reportsPerPage);
  const startIndex = (currentPage - 1) * reportsPerPage;
  const endIndex = startIndex + reportsPerPage;
  const paginatedReports = filteredReports.slice(startIndex, endIndex);
  const displayReports = isMobile ? filteredReports.slice(0, mobileDisplayCount) : paginatedReports;

  const getPaginationItems = () => {
    const items = [];
    const maxVisible = 5;
    
    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        items.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) items.push(i);
        items.push('ellipsis');
        items.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        items.push(1);
        items.push('ellipsis');
        for (let i = totalPages - 3; i <= totalPages; i++) items.push(i);
      } else {
        items.push(1);
        items.push('ellipsis');
        items.push(currentPage - 1);
        items.push(currentPage);
        items.push(currentPage + 1);
        items.push('ellipsis');
        items.push(totalPages);
      }
    }
    
    return items;
  };

  const handleReportClick = (report: ReportItem) => {
    if (report.category === "hair") {
      navigate(`/hair-analysis/${report.id}`);
    } else if (report.category === "skin") {
      navigate(`/skin-analysis/${report.id}`);
    } else if (report.category === "medicine") {
      if (report.reportId) {
        navigate(`/medicine-analysis/${report.reportId}`);
      } else {
        toast.error("Report details not found for this item.");
      }
    } else if (report.category === "cosmetic") {
      if (report.reportId) {
        navigate(`/cosmetic-analysis/${report.reportId}`);
      } else {
        toast.error("Report details not found for this item.");
      }
    } else if (report.category === "hair_product") {
      if (report.reportId) {
        navigate(`/hair-product-analysis/${report.reportId}`);
      } else {
        toast.error("Report details not found for this item.");
      }
    } else if (report.category === "diet") {
      navigate(`/diet`);
    } else {
      toast.error("Unable to open this report type");
    }
  };

  const categories = [
    { value: "all", label: "All", emoji: "📊", activeColor: "bg-foreground" },
    { value: "medicine", label: "Medicine", emoji: "💊", activeColor: "bg-category-medicine" },
    { value: "cosmetic", label: "Cosmetic", emoji: "💄", activeColor: "bg-category-cosmetic" },
    { value: "skin", label: "Skin", emoji: "🧴", activeColor: "bg-category-skin" },
    { value: "hair", label: "Hair", emoji: "💇‍♀️", activeColor: "bg-category-hair" },
    { value: "hair_product", label: "Hair Care", emoji: "🧴", activeColor: "bg-category-hair" },
    { value: "diet", label: "Diet", emoji: "🍱", activeColor: "bg-scoring-good" }
  ];

  // Group reports by time period
  const groupReportsByTime = (reports: ReportItem[]) => {
    const today: ReportItem[] = [];
    const thisWeek: ReportItem[] = [];
    const earlier: ReportItem[] = [];
    
    reports.forEach(report => {
      const date = new Date(report.createdAt);
      if (isToday(date)) {
        today.push(report);
      } else if (isThisWeek(date)) {
        thisWeek.push(report);
      } else {
        earlier.push(report);
      }
    });
    
    return { today, thisWeek, earlier };
  };

  const groupedReports = groupReportsByTime(displayReports);

  if (error) {
    toast.error("Failed to load reports");
  }

  // Mobile View - Redesigned with Soft & Friendly Theme
  if (isMobile) {
    const avgScore = reports && reports.length > 0 
      ? Math.round(reports.reduce((acc, r) => acc + r.score, 0) / reports.length) 
      : 0;
    const categoryCount = reports ? new Set(reports.map(r => r.category)).size : 0;

    const quickStats = [
      { icon: <BarChart3 className="h-4 w-4" />, value: reports?.length || 0, label: 'Reports', color: 'text-primary' },
      { icon: <Star className="h-4 w-4" />, value: avgScore, label: 'Avg Score', color: 'text-scoring-average' },
      { icon: <TrendingUp className="h-4 w-4" />, value: categoryCount, label: 'Types', color: 'text-category-skin' }
    ];

    const categoryOptions = categories.map(cat => ({
      value: cat.value,
      label: cat.label,
      emoji: cat.emoji,
      activeColor: cat.activeColor
    }));

    return (
      <MobilePageTemplate loading={isLoading} noPadding>
        <PullToRefresh onRefresh={async () => { await refetch(); }}>
          {/* Sticky header: summary stats + search + filters */}
          <div
            className="sticky z-40 bg-card/90 backdrop-blur-xl border-b border-border/50"
            style={{
              top: 0,
              paddingTop: 'env(safe-area-inset-top)',
            }}
          >
            {reports && reports.length > 0 && (
              <QuickStatsBar stats={quickStats} />
            )}
            <div className="p-3 space-y-3">

            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search your reports..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="pl-10 pr-9 h-11 rounded-xl border-border/50 bg-muted/40 focus:bg-card transition-colors shadow-sm"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Sort — compact, icon-led to match the desktop control */}
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
                <SelectTrigger
                  aria-label="Sort reports"
                  className="h-11 w-11 px-0 rounded-xl border-border/50 bg-muted/40 shadow-sm shrink-0 justify-center [&>svg:last-child]:hidden"
                >
                  <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
                </SelectTrigger>
                <SelectContent align="end">
                  {SORT_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value} className="text-[13px]">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </motion.div>

            {/* Soft Pill Filters */}
            <CategoryPillSelector
              options={categoryOptions}
              selected={selectedCategory}
              onChange={setSelectedCategory}
              compact
            />
            {rangeChips}

            {hasActiveFilters && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-3 w-3" />
                  Clear filters
                </button>
              </div>
            )}
            </div>
          </div>



          {/* Reports List with Time Grouping and Staggered Animation */}
          <div className="p-3 pb-28">
            <AnimatePresence mode="wait">
              {filteredReports.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <MobileEmptyState
                    icon={<FileText />}
                    title={searchTerm || selectedCategory !== "all" ? "No matching reports" : "Start Your Health Journey"}
                    description={searchTerm || selectedCategory !== "all" ? "Try adjusting your search or filters" : "Create your first analysis to see detailed health insights"}
                    action={
                      <motion.div whileTap={{ scale: 0.95 }}>
                        <Button 
                          onClick={() => navigate('/scan')} 
                          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl px-6 py-2.5 shadow-lg shadow-primary/20"
                        >
                          Start Analysis
                        </Button>
                      </motion.div>
                    }
                  />
                </motion.div>
              ) : (
                <motion.div 
                  className="space-y-5"
                  initial="hidden"
                  animate="visible"
                  variants={{
                    hidden: { opacity: 0 },
                    visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
                  }}
                >
                  {/* Today's Reports */}
                  {groupedReports.today.length > 0 && (
                    <div className="space-y-2">
                      <MobileSectionHeader title="Today" />
                      {groupedReports.today.map((report, index) => (
                        <AnimatedListItem key={`${report.type}-${report.id}`} index={index}>
                          <ReportCard 
                            report={report} 
                            onClick={handleReportClick} 
                            viewMode="mobile" 
                            index={index} 
                          />
                        </AnimatedListItem>
                      ))}
                    </div>
                  )}
                  
                  {/* This Week's Reports */}
                  {groupedReports.thisWeek.length > 0 && (
                    <div className="space-y-2">
                      <MobileSectionHeader title="This Week" />
                      {groupedReports.thisWeek.map((report, index) => (
                        <AnimatedListItem 
                          key={`${report.type}-${report.id}`} 
                          index={index + groupedReports.today.length}
                        >
                          <ReportCard 
                            report={report} 
                            onClick={handleReportClick} 
                            viewMode="mobile" 
                            index={index + groupedReports.today.length} 
                          />
                        </AnimatedListItem>
                      ))}
                    </div>
                  )}
                  
                  {/* Earlier Reports */}
                  {groupedReports.earlier.length > 0 && (
                    <div className="space-y-2">
                      <MobileSectionHeader title="Earlier" />
                      {groupedReports.earlier.map((report, index) => (
                        <AnimatedListItem 
                          key={`${report.type}-${report.id}`} 
                          index={index + groupedReports.today.length + groupedReports.thisWeek.length}
                        >
                          <ReportCard 
                            report={report} 
                            onClick={handleReportClick} 
                            viewMode="mobile" 
                            index={index + groupedReports.today.length + groupedReports.thisWeek.length} 
                          />
                        </AnimatedListItem>
                      ))}
                    </div>
                  )}
                  
                  {/* Infinite scroll trigger */}
                  {mobileDisplayCount < filteredReports.length && (
                    <div ref={observerTarget} className="py-4 flex justify-center">
                      {isLoadingMore && (
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex items-center gap-2 text-muted-foreground"
                        >
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm">Loading more...</span>
                        </motion.div>
                      )}
                    </div>
                  )}
                  
                  {/* End of list indicator */}
                  {mobileDisplayCount >= filteredReports.length && filteredReports.length > mobileReportsPerLoad && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="py-6 text-center"
                    >
                      <p className="text-sm text-muted-foreground">✨ You've seen all your reports</p>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </PullToRefresh>
      </MobilePageTemplate>
    );
  }

  // Desktop view
  const desktopAvgScore = reports && reports.length > 0
    ? Math.round(reports.reduce((acc, r) => acc + r.score, 0) / reports.length)
    : 0;
  const desktopCategoryCount = reports ? new Set(reports.map(r => r.category)).size : 0;

  const renderDesktopGroup = (title: string, items: ReportItem[], offset: number) => (
    items.length > 0 && (
      <section className="space-y-3">
        <div className="flex items-center gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {title}
          </h3>
          <span className="text-[11px] font-medium text-muted-foreground/80 px-2 py-0.5 rounded-full bg-muted">
            {items.length}
          </span>
          <div className="flex-1 h-px bg-border/60" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((report, index) => (
            <ReportCard
              key={`${report.type}-${report.id}`}
              report={report}
              onClick={handleReportClick}
              viewMode="desktop"
              index={index + offset}
            />
          ))}
        </div>
      </section>
    )
  );

  const desktopGrouped = groupReportsByTime(filteredReports);

  return (
    <div className="w-full bg-gradient-to-b from-background via-background to-muted/30">
      {/* Sticky unified toolbar — KPIs + filters + sort + view + primary CTA all in one row */}
      <div className="sticky top-14 z-40 bg-card/85 backdrop-blur-md border-b border-border/60">
        <div className="max-w-7xl mx-auto px-6 py-3">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Search */}
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search reports..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-10 pr-9 h-10 rounded-full border-border/70 bg-background shadow-none focus-visible:ring-1 focus-visible:ring-foreground/20"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category pills */}
            <div className="flex flex-wrap gap-1.5">
              {categories.map(category => {
                const isActive = selectedCategory === category.value;
                const colorMap: Record<string, string> = {
                  all: "bg-foreground text-background",
                  medicine: "bg-category-medicine-light text-category-medicine ring-1 ring-category-medicine/30",
                  cosmetic: "bg-category-cosmetic-light text-category-cosmetic ring-1 ring-category-cosmetic/30",
                  skin: "bg-category-skin-light text-category-skin ring-1 ring-category-skin/30",
                  hair: "bg-category-hair-light text-category-hair ring-1 ring-category-hair/30",
                  hair_product: "bg-category-hair-light text-category-hair ring-1 ring-category-hair/30",
                  diet: "bg-scoring-good/10 text-scoring-good ring-1 ring-scoring-good/30",
                };
                return (
                  <button
                    key={category.value}
                    onClick={() => setSelectedCategory(category.value)}
                    aria-pressed={isActive}
                    aria-label={`Filter: ${category.label}`}
                    className={cn(
                      "h-8 px-3 rounded-full text-[12.5px] font-medium transition-all whitespace-nowrap",
                      isActive
                        ? cn(colorMap[category.value] || "bg-foreground text-background", "shadow-sm scale-[1.02]")
                        : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {category.label}
                  </button>
                );
              })}
            </div>

            {/* Clear filters — appears when any filter is active */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-full text-[12px] font-medium text-muted-foreground bg-muted/60 hover:bg-muted hover:text-foreground transition-colors border border-border/60"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            )}

            {/* Right cluster: KPI chips, result count, sort, view toggle, primary CTA */}
            <div className="ml-auto flex items-center gap-2 flex-wrap">
              {/* KPI chips */}
              <div className="hidden xl:flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60">
                  <BarChart3 className="h-3 w-3 text-primary" />
                  <span className="text-[11px] text-muted-foreground">Reports</span>
                  <span className="text-[11px] font-bold text-foreground tabular-nums">
                    {reports?.length ?? 0}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60">
                  <Star className="h-3 w-3 text-scoring-average" />
                  <span className="text-[11px] text-muted-foreground">Avg</span>
                  <span className="text-[11px] font-bold text-foreground tabular-nums">
                    {desktopAvgScore}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60">
                  <TrendingUp className="h-3 w-3 text-category-skin" />
                  <span className="text-[11px] text-muted-foreground">Cats</span>
                  <span className="text-[11px] font-bold text-foreground tabular-nums">
                    {desktopCategoryCount}
                  </span>
                </div>
              </div>

              <span className="hidden lg:inline text-[11.5px] text-muted-foreground tabular-nums">
                {filteredReports.length} {filteredReports.length === 1 ? "report" : "reports"}
              </span>

              {/* Sort */}
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
                <SelectTrigger
                  aria-label="Sort reports"
                  className="h-9 w-[150px] rounded-full bg-background border-border/70 text-[12.5px] shadow-none focus:ring-1 focus:ring-foreground/20"
                >
                  <ArrowUpDown className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value} className="text-[13px]">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* View mode toggle: Grid / List */}
              <div className="flex items-center gap-1 p-1 rounded-full bg-muted/60 border border-border/60">
                <button
                  onClick={() => setDesktopViewMode("grid")}
                  aria-pressed={desktopViewMode === "grid"}
                  aria-label="Grid view"
                  className={cn(
                    "flex items-center gap-1.5 h-7 px-3 rounded-full text-[11.5px] font-medium transition-all",
                    desktopViewMode === "grid"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Grid
                </button>
                <button
                  onClick={() => setDesktopViewMode("list")}
                  aria-pressed={desktopViewMode === "list"}
                  aria-label="List view"
                  className={cn(
                    "flex items-center gap-1.5 h-7 px-3 rounded-full text-[11.5px] font-medium transition-all",
                    desktopViewMode === "list"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <List className="h-3.5 w-3.5" /> List
                </button>
              </div>

              {/* Primary CTA */}
              <Button
                onClick={() => navigate('/scan')}
                className="h-9 px-4 rounded-full bg-foreground text-background hover:bg-foreground/90 shadow-sm"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                New scan
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop reports content */}
      <div className="max-w-7xl mx-auto px-6 pt-6 pb-10">
        <div className="mb-4">{rangeChips}</div>
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse rounded-xl overflow-hidden border-border/60">
                <div className="h-40 bg-muted"></div>
                <div className="p-4 space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </div>
              </Card>
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="text-center py-24">
            <div className="bg-category-skin-light rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-5 ring-4 ring-category-skin/10">
              <FileText className="h-9 w-9 text-category-skin" />
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-2">No reports yet</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
              {searchTerm || selectedCategory !== "all"
                ? "Try adjusting your search or filter criteria."
                : "Start by scanning a product or analyzing your skin or hair."}
            </p>
            <Button
              onClick={() => navigate('/scan')}
              className="rounded-full px-6 h-10"
            >
              <Scan className="mr-2 h-4 w-4" />
              Start analysis
            </Button>
          </div>
        ) : desktopViewMode === "list" ? (
          <>
            {/* Table-style list */}
            <div className="rounded-xl bg-card border border-border/70 overflow-hidden">
              <div className="grid grid-cols-[80px_1fr_90px_110px_24px] gap-3 px-4 py-2.5 bg-muted/40 border-b border-border/60 text-[10.5px] uppercase tracking-[0.16em] font-semibold text-muted-foreground">
                <div>Category</div>
                <div>Report</div>
                <div className="text-right">Score</div>
                <div className="text-right">Date</div>
                <div />
              </div>
              <div className="divide-y divide-border/50">
                {paginatedReports.map((report, index) => {
                  const colorMap: Record<string, { dot: string; text: string }> = {
                    medicine: { dot: "bg-category-medicine", text: "text-category-medicine" },
                    cosmetic: { dot: "bg-category-cosmetic", text: "text-category-cosmetic" },
                    skin: { dot: "bg-category-skin", text: "text-category-skin" },
                    hair: { dot: "bg-category-hair", text: "text-category-hair" },
                    hair_product: { dot: "bg-category-hair", text: "text-category-hair" },
                    diet: { dot: "bg-scoring-good", text: "text-scoring-good" },
                  };
                  const colors = colorMap[report.category] || { dot: "bg-muted-foreground", text: "text-muted-foreground" };
                  const labelMap: Record<string, string> = {
                    medicine: "Medicine",
                    cosmetic: "Cosmetic",
                    skin: "Skin",
                    hair: "Hair",
                    hair_product: "Hair Care",
                    diet: "Diet",
                  };
                  return (
                    <motion.div
                      key={`${report.type}-${report.id}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index, 12) * 0.02 }}
                      onClick={() => handleReportClick(report)}
                      className="grid grid-cols-[80px_1fr_90px_110px_24px] gap-3 px-4 py-3 items-center hover:bg-muted/40 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", colors.dot)} />
                        <span className={cn("text-[10.5px] uppercase tracking-wider font-semibold truncate", colors.text)}>
                          {labelMap[report.category] || "Report"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 min-w-0">
                        {report.imageUrl ? (
                          <img loading="lazy" decoding="async"
                            src={report.imageUrl}
                            alt=""
                            className="w-9 h-9 rounded-md object-cover ring-1 ring-border/60 shrink-0"
                          />
                        ) : (
                          <div className={cn("w-9 h-9 rounded-md shrink-0", "bg-muted")} />
                        )}
                        <span className="text-sm font-medium text-foreground line-clamp-2 break-words group-hover:text-primary transition-colors">
                          {report.name}
                        </span>
                      </div>
                      <div className={cn(
                        "text-right text-[13px] font-bold tabular-nums",
                        report.score > 0 ? getScoringTextColor(report.score) : "text-muted-foreground/50"
                      )}>
                        {report.score > 0 ? report.score : "—"}
                      </div>
                      <div className="text-right text-[11.5px] text-muted-foreground tabular-nums">
                        {format(new Date(report.createdAt), "MMM d, yyyy")}
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex justify-center">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      />
                    </PaginationItem>
                    {getPaginationItems().map((item, index) => (
                      <PaginationItem key={index}>
                        {item === 'ellipsis' ? (
                          <PaginationEllipsis />
                        ) : (
                          <PaginationLink
                            onClick={() => setCurrentPage(item as number)}
                            isActive={currentPage === item}
                            className="cursor-pointer"
                          >
                            {item}
                          </PaginationLink>
                        )}
                      </PaginationItem>
                    ))}
                    <PaginationItem>
                      <PaginationNext
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {paginatedReports.map((report, index) => (
                <ReportCard
                  key={`${report.type}-${report.id}`}
                  report={report}
                  onClick={handleReportClick}
                  viewMode="desktop"
                  index={index}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex justify-center">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      />
                    </PaginationItem>

                    {getPaginationItems().map((item, index) => (
                      <PaginationItem key={index}>
                        {item === 'ellipsis' ? (
                          <PaginationEllipsis />
                        ) : (
                          <PaginationLink
                            onClick={() => setCurrentPage(item as number)}
                            isActive={currentPage === item}
                            className="cursor-pointer"
                          >
                            {item}
                          </PaginationLink>
                        )}
                      </PaginationItem>
                    ))}

                    <PaginationItem>
                      <PaginationNext
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Reports;
