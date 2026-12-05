import AnalysisProgressOverlay from "@/consumer/components/scan/AnalysisProgressOverlay";
import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CameraInterface } from "@/components/CameraInterface";
import { EnhancedMobileCameraInterface } from "@/components/mobile/EnhancedMobileCameraInterface";
import { Header } from "@/components/Header";
import { useProductAnalysis } from "@/hooks/useProductAnalysis";
import { CategorySelection } from "@/components/CategorySelection";
import { useToast } from "@/components/ui/use-toast";
import { ProductCategory } from "@/components/reports/types";
import { CategoryBackground } from "@/components/ui/CategoryBackground";
import { motion } from "framer-motion";
import { ScanTabs } from "@/components/scan/ScanTabs";
import { CinemaScanLayout } from "@/consumer/components/scan/CinemaScanLayout";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { Pill, Palette, Eye, Scissors, Zap } from "lucide-react";
import { SEOHead } from "@/components/seo/SEOHead";
import { MedicalEntitySchema } from "@/components/seo/MedicalEntitySchema";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { cn } from "@/lib/utils";
import { useAnalyticsTracking } from "@/hooks/useAnalyticsTracking";

const Scan = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  const urlCategory = queryParams.get('category') as ProductCategory | null;
  const showSelection = queryParams.get('select') === 'true';
  const { isMobile } = useMobileDetection();

  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [mostUsed, setMostUsed] = useState<ProductCategory>('medicine'); // Could be dynamic based on user data

  const { analyzeProduct, isProcessing: isAnalyzing } = useProductAnalysis();
  const { toast } = useToast();
  const { trackEvent, trackInteraction } = useAnalyticsTracking();
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (isMobile) {
      if (showSelection) {
        setSelectedCategory(null);
        return;
      }
      
      if (urlCategory) {
        setSelectedCategory(urlCategory);
      } else {
        setSelectedCategory(null);
        navigate('/scan?select=true', { replace: true });
      }
    } else {
      if (showSelection) {
        navigate('/scan?category=medicine', { replace: true });
        return;
      }
      
      setSelectedCategory(urlCategory || 'medicine');
    }
  }, [isMobile, urlCategory, showSelection, navigate]);

  const handleSuccess = async (scanId: string, imageUrl: string) => {
    if (!selectedCategory || selectedCategory === "neutral") {
      toast({
        title: "❌ Invalid Category",
        description: "Please select a valid analysis category",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      await analyzeProduct(scanId, imageUrl, selectedCategory);
    } catch (error) {
      console.error('Analysis error:', error);
      toast({
        title: "❌ Analysis failed",
        description: typeof error === 'object' && error !== null 
          ? error.message || "Failed to analyze. Please try again." 
          : "Failed to analyze. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMobilePhotoTaken = async (scanId: string, imageUrl: string) => {
    if (!selectedCategory || selectedCategory === "neutral") {
      toast({
        title: "❌ Invalid Category",
        description: "Please select a valid analysis category",
        variant: "destructive",
      });
      return;
    }

    try {
      await analyzeProduct(scanId, imageUrl, selectedCategory);
    } catch (error) {
      console.error('Mobile analysis error:', error);
      toast({
        title: "❌ Analysis failed", 
        description: error instanceof Error ? error.message : "Failed to analyze. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleCategorySelect = (
    category: ProductCategory,
    source: 'hero' | 'grid' | 'wide' | 'desktop' = 'desktop'
  ) => {
    if (category === 'neutral') return;

    // Fire-and-forget analytics — never blocks navigation
    void trackEvent('scan_category_selected', {
      category,
      source,
      device: isMobile ? 'mobile' : 'desktop',
    });
    void trackInteraction({
      interaction_type: 'click',
      element_id: `scan-tile-${category}`,
      element_type: 'category_tile',
      page_path: '/scan',
      additional_data: { category, source, device: isMobile ? 'mobile' : 'desktop' },
    });

    setSelectedCategory(category);
    navigate(`/scan?category=${category}`, { replace: true });
  };

  const handleBack = () => {
    if (isMobile) {
      setSelectedCategory(null);
      navigate(`/scan?select=true`, { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  // Mobile camera view
  if (isMobile && selectedCategory) {
    return (
      <>
        <SEOHead 
          title={`${selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1)} Scanner - AI Analysis | Medikno`}
          description={`AI-powered ${selectedCategory} analysis. Scan and get instant safety reports, ingredient analysis, and health insights.`}
          keywords={[`${selectedCategory} scanner`, `AI ${selectedCategory} analysis`, `${selectedCategory} safety`, 'health scanner']}
          canonicalUrl={`/scan/${selectedCategory}`}
          noIndex={true}
        />
        <EnhancedMobileCameraInterface
          onPhotoTaken={handleMobilePhotoTaken}
          category={selectedCategory}
          onBack={handleBack}
          isProcessing={isProcessing || isAnalyzing}
        />
        <AnalysisProgressOverlay open={isProcessing || isAnalyzing} />
      </>
    );
  }

  // Mobile Category Selection — Light Modern Tiles
  if (isMobile && !selectedCategory) {
    const categories = [
      {
        id: 'medicine' as ProductCategory,
        icon: Pill,
        title: 'Medicine',
        subtitle: 'Scan pills & medication labels',
        tint: 'bg-category-medicine/8',
        gradient: 'from-category-medicine/10 to-category-medicine/3',
        iconColor: 'text-category-medicine',
      },
      {
        id: 'cosmetic' as ProductCategory,
        icon: Palette,
        title: 'Cosmetics',
        subtitle: 'Beauty & skincare',
        tint: 'bg-category-cosmetic/8',
        gradient: 'from-category-cosmetic/10 to-category-cosmetic/3',
        iconColor: 'text-category-cosmetic',
      },
      {
        id: 'skin' as ProductCategory,
        icon: Eye,
        title: 'Skin',
        subtitle: 'Face & skin health',
        tint: 'bg-category-skin/8',
        gradient: 'from-category-skin/10 to-category-skin/3',
        iconColor: 'text-category-skin',
      },
      {
        id: 'hair' as ProductCategory,
        icon: Scissors,
        title: 'Hair',
        subtitle: 'Hair & scalp check',
        tint: 'bg-category-hair/8',
        gradient: 'from-category-hair/10 to-category-hair/3',
        iconColor: 'text-category-hair',
      },
    ];

    const hero = categories[0];
    const grid = [categories[1], categories[2]];
    const wide = categories[3];

    return (
      <MobilePageTemplate>
        <div className="-mx-1 xs:mx-0 space-y-3 xs:space-y-4">
          {/* Header */}
          <motion.div
            initial={{ y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="mb-1 xs:mb-2 pt-1"
          >
            <h1 className="sr-only">Scan</h1>
            <p className="text-sm text-muted-foreground mt-0.5">AI-powered analysis</p>
          </motion.div>

          {/* Hero tile — Medicine */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06, type: 'spring', stiffness: 160 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleCategorySelect(hero.id, 'hero')}
            className={cn(
              'relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br p-4 xs:p-5 shadow-sm cursor-pointer',
              hero.gradient,
            )}
          >
            {/* subtle decorative blob */}
            <div className={cn('absolute -right-10 -top-10 w-20 h-20 xs:w-28 xs:h-28 rounded-full pointer-events-none', hero.tint)} />

            <div className="relative flex items-start gap-3 xs:gap-4">
              <div className="w-11 h-11 xs:w-12 xs:h-12 rounded-2xl bg-white/70 backdrop-blur-sm flex items-center justify-center shadow-sm shrink-0">
                <hero.icon className={cn('w-5 h-5 xs:w-6 xs:h-6', hero.iconColor)} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1">
                  <h3 className="font-semibold text-foreground text-base xs:text-lg">{hero.title}</h3>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-scoring-average/10 text-scoring-average whitespace-nowrap">
                    ★ Popular
                  </span>
                </div>
                <p className="text-xs xs:text-sm text-muted-foreground leading-relaxed line-clamp-2">{hero.subtitle}</p>
              </div>
            </div>
          </motion.div>

          {/* 2-up grid — Cosmetics + Skin */}
          <div className="grid grid-cols-2 gap-2.5 xs:gap-3">
            {grid.map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 + idx * 0.06, type: 'spring', stiffness: 160 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleCategorySelect(cat.id, 'grid')}
                className={cn(
                  'rounded-3xl border border-border/60 bg-gradient-to-br p-3.5 xs:p-4 shadow-sm cursor-pointer flex flex-col',
                  cat.gradient,
                )}
              >
                <div className="w-10 h-10 xs:w-11 xs:h-11 rounded-2xl bg-white/70 backdrop-blur-sm flex items-center justify-center mb-2.5 xs:mb-3 shadow-sm">
                  <cat.icon className={cn('w-5 h-5', cat.iconColor)} />
                </div>
                <h3 className="font-semibold text-foreground text-sm xs:text-base">{cat.title}</h3>
                <p className="text-[11px] xs:text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2 min-h-[2.25rem]">{cat.subtitle}</p>
              </motion.div>
            ))}
          </div>

          {/* Wide tile — Hair */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24, type: 'spring', stiffness: 160 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleCategorySelect(wide.id, 'wide')}
            className={cn(
              'rounded-3xl border border-border/60 bg-gradient-to-br p-3.5 xs:p-4 shadow-sm cursor-pointer flex items-center gap-3 xs:gap-4',
              wide.gradient,
            )}
          >
            <div className="w-11 h-11 rounded-2xl bg-white/70 backdrop-blur-sm flex items-center justify-center shadow-sm shrink-0">
              <wide.icon className={cn('w-5 h-5', wide.iconColor)} />
            </div>
            <div className="flex-1 min-w-0 pr-1">
              <h3 className="font-semibold text-foreground text-sm xs:text-base truncate">{wide.title}</h3>
              <p className="text-[11px] xs:text-xs text-muted-foreground mt-0.5 line-clamp-1">{wide.subtitle}</p>
            </div>
            <span className="shrink-0 text-xl text-muted-foreground/70 leading-none">›</span>
          </motion.div>

          {/* Bottom info */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="text-center pt-2 xs:pt-4 pb-2"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-muted/50 rounded-full">
              <Zap className="w-3.5 h-3.5 text-primary" />
              <p className="text-xs text-muted-foreground">AI analysis in seconds</p>
            </div>
          </motion.div>
        </div>
      </MobilePageTemplate>
    );
  }

  // Desktop view — Cinema Capture
  const desktopCategory: ProductCategory =
    selectedCategory && selectedCategory !== "neutral" ? selectedCategory : "medicine";

  return (
    <>
      <SEOHead
        title="AI Health Scanner - Medicine, Cosmetic, Skin & Hair Analysis | Medikno"
        description="Scan medicines, cosmetics, analyze skin & hair health with AI. Get instant safety reports, ingredient analysis, and personalized health insights."
        keywords={['AI scanner', 'medicine scanner', 'cosmetic analysis', 'skin scanner', 'hair analysis', 'health scanner']}
        canonicalUrl="/scan"
      />
      <MedicalEntitySchema
        type="MedicalWebPage"
        name="AI Health Scanner"
        description="Multi-category AI-powered health analysis scanner"
        audience="General"
      />

      <CinemaScanLayout
        selectedCategory={desktopCategory}
        onSelectCategory={handleCategorySelect}
        onSuccess={handleSuccess}
        onBack={handleBack}
        isLoading={isProcessing || isAnalyzing}
      />
      <AnalysisProgressOverlay open={isProcessing || isAnalyzing} />
    </>
  );
};

export default Scan;
