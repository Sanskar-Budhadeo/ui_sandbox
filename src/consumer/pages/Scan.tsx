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
import { ScanTabs } from "@/components/scan/ScanTabs";
import { CinemaScanLayout } from "@/consumer/components/scan/CinemaScanLayout";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { SEOHead } from "@/components/seo/SEOHead";
import { MedicalEntitySchema } from "@/components/seo/MedicalEntitySchema";
import { useAnalyticsTracking } from "@/hooks/useAnalyticsTracking";
import { MobileScanRedesign } from "@/consumer/components/scan/MobileScanRedesign";

const Scan = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryParams = new URLSearchParams(location.search);
  // Support both ?category= and ?mode= for deep links (e.g. /scan?mode=skin)
  const urlCategory = (queryParams.get('category') || queryParams.get('mode')) as ProductCategory | null;
  const urlSource: "camera" | "gallery" =
    queryParams.get("source") === "gallery" ? "gallery" : "camera";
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
      // Desktop
      if (showSelection && window.innerWidth >= 768) {
        navigate("/scan?category=medicine", { replace: true });
      } else if (!showSelection) {
        setSelectedCategory(urlCategory || "medicine");
      }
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
    source: 'hero' | 'grid' | 'wide' | 'desktop' | 'mobile' = 'desktop',
    captureSource?: "camera" | "gallery"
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
    navigate(
      `/scan?category=${category}${captureSource === "gallery" ? "&source=gallery" : ""}`,
      { replace: true }
    );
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
          initialSource={urlSource}
        />
        <AnalysisProgressOverlay open={isProcessing || isAnalyzing} />
      </>
    );
  }

  // Mobile Category Selection — Redesigned Scan Studio
  if (isMobile && !selectedCategory) {
    return (
      <>
        <SEOHead
          title="Scan Studio | Medikno"
          description="Choose a lens for instant AI health and product analysis."
          canonicalUrl="/scan"
          noIndex={true}
        />
        <MobileScanRedesign
          onSelectCategory={(cat, captureSource) =>
            handleCategorySelect(cat, "mobile", captureSource)
          }
        />
      </>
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