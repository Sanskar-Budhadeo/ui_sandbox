import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { CosmeticReport } from '@/consumer/components/reports/product-analysis/CosmeticReport';
import { ConsumerCosmeticReport } from '@/components/reports/consumer/ConsumerCosmeticReport';
import { Navigation } from '@/components/Navigation';
import { StandardReportHeader } from '@/consumer/components/reports/shared/ReportHeader';
import { PersonalizationBanner } from '@/consumer/components/reports/shared/PersonalizationBanner';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { ReportActionBar } from '@/consumer/components/reports/shared/ReportActionBar';
import { useToast } from '@/hooks/use-toast';
import type { Profile } from '@/integrations/supabase/types/profile-types';

const fetchCosmeticReport = async (reportId: string) => {
  const { data: reportData, error: reportError } = await supabase
    .from('reports')
    .select(`
      *,
      scans!inner(
        id,
        product_name,
        product_category,
        image_url
      )
    `)
    .eq('id', reportId)
    .single();

  if (reportError) {
    throw new Error('Failed to fetch report data');
  }

  if (!reportData) {
    throw new Error('Report not found');
  }

  if (reportData.scans.product_category !== 'cosmetic') {
    throw new Error(`This is not a cosmetic report. Category: ${reportData.scans.product_category}`);
  }

  const { data: cosmeticData, error: cosmeticError } = await supabase
    .from('cosmetic_analysis_results')
    .select('*')
    .eq('report_id', reportId)
    .single();

  const analysis = {
    id: reportData.id,
    created_at: reportData.created_at,
    safety_score: reportData.safety_score || 0,
    authenticity_score: reportData.authenticity_score || 0,
    usage_complexity_score: reportData.usage_complexity_score || 0,
    risk_factor_rating: reportData.risk_factor_rating || 0,
    skin_safety_index: cosmeticData?.skin_safety_index || 0,
    comedogenic_rating: cosmeticData?.comedogenic_rating || 0,
    environmental_impact_score: cosmeticData?.environmental_impact_score || 0,
    shelf_life_stability: cosmeticData?.shelf_life_stability || 0,
    skin_type_compatibility: typeof cosmeticData?.skin_type_compatibility === 'object' && cosmeticData?.skin_type_compatibility !== null 
      ? cosmeticData.skin_type_compatibility as { dry: boolean; oily: boolean; sensitive: boolean; combination: boolean; }
      : { dry: false, oily: false, sensitive: false, combination: false },
    ingredients: reportData.ingredients || [],
    warnings: reportData.warnings || [],
    usage_guidelines: reportData.usage_guidelines || '',
    storage_requirements: reportData.storage_requirements || '',
    age_specific_analysis: cosmeticData?.age_specific_analysis as any || null,
    ingredient_intelligence: cosmeticData?.ingredient_intelligence as any || null,
    authenticity_verification: cosmeticData?.authenticity_verification as any || null,
    lifestyle_integration: cosmeticData?.lifestyle_integration as any || null,
    scientific_analysis: cosmeticData?.scientific_analysis as any || null,
    personalization_analysis: cosmeticData?.personalization_analysis as any || null,
    user_profile_compatibility: cosmeticData?.user_profile_compatibility as any || null,
    personalized_recommendations: cosmeticData?.personalized_recommendations || [],
    personalized_warnings: cosmeticData?.personalized_warnings || [],
    product_category_type: cosmeticData?.product_category_type as 'skin' | 'hair' | 'both' || 'skin',
    product_usage_description: cosmeticData?.product_usage_description || null,
    extracted_product_name: cosmeticData?.extracted_product_name || null,
    plain_english_explanations: (cosmeticData?.plain_english_explanations || {}) as any,
    category: 'cosmetic'
  };

  return {
    ...reportData,
    analysis,
    productName: reportData.scans?.product_name || 'Unknown Cosmetic Product',
    imageUrl: reportData.scans?.image_url || null,
    scanId: reportData.scans?.id || null,
    category: 'cosmetic'
  };
};

const CosmeticAnalysisReport: React.FC = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const { isMobile } = useMobileDetection();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isRegenerating, setIsRegenerating] = useState(false);

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['cosmetic-report', reportId],
    queryFn: () => fetchCosmeticReport(reportId!),
    enabled: !!reportId,
    retry: 1
  });

  const { data: userProfile } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async (): Promise<Profile | null> => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (error) return null;
      return data as Profile;
    },
    enabled: !!user?.id
  });

  const handleRegenerate = async () => {
    if (!report?.scanId || !report?.imageUrl) {
      toast({
        title: "Cannot regenerate",
        description: "Missing scan data or image URL.",
        variant: "destructive"
      });
      return;
    }

    setIsRegenerating(true);
    try {
      const { error } = await supabase.functions.invoke('analyze-cosmetic', {
        body: { 
          scan_id: report.scanId,
          image_url: report.imageUrl,
          forceRegenerate: true
        }
      });

      if (error) throw error;

      // Invalidate and refetch the report
      await queryClient.invalidateQueries({ queryKey: ['cosmetic-report', reportId] });
      
      toast({
        title: "Analysis Updated",
        description: "Your cosmetic analysis has been refreshed with the latest data.",
      });
    } catch (err) {
      console.error('Regeneration error:', err);
      toast({
        title: "Regeneration Failed",
        description: "Failed to refresh the analysis. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  // Desktop layout
  if (!isMobile) {
    if (isLoading) {
      return (
        <div className="w-full bg-background">
          <Navigation />
          <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
            <div className="animate-pulse space-y-4 p-8 w-full max-w-4xl">
              <div className="h-12 bg-muted rounded w-1/2 mx-auto"></div>
              <div className="h-48 bg-muted rounded"></div>
            </div>
          </div>
        </div>
      );
    }

    if (error || !report) {
      return (
        <div className="w-full bg-background">
          <Navigation />
          <div className="container mx-auto px-4 py-8 text-center">
            <h2 className="text-xl font-semibold mb-2">Report Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The cosmetic analysis report could not be found or loaded.
            </p>
            <Button onClick={() => navigate('/reports')} variant="outline">
              Back to Reports
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full bg-background print:bg-white">
        <div className="print:hidden">
        </div>
        
        <div className="print:pt-0 mt-16">
          <StandardReportHeader
            title={report.productName}
            category="cosmetic"
            analysisDate={report.analysis.created_at}
            reportId={report.analysis.id}
            imageUrl={report.imageUrl}
            patientId={user?.id}
          />
          
          <PersonalizationBanner 
            profile={userProfile} 
            className="mx-4 mt-6 mb-6 print:hidden" 
          />
          

          <div id="analysis-report">
            <CosmeticReport
              analysis={report.analysis}
              productName={report.productName}
              imageUrl={report.imageUrl}
            />
          </div>
        </div>
      </div>
    );
  }

  // Mobile layout with MobilePageTemplate
  if (error || (!report && !isLoading)) {
    return (
      <MobilePageTemplate>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold mb-2">Report Not Found</h2>
          <p className="text-muted-foreground mb-4">
            The cosmetic analysis report could not be found or loaded.
          </p>
          <Button onClick={() => navigate('/reports')} variant="outline">
            Back to Reports
          </Button>
        </div>
      </MobilePageTemplate>
    );
  }

  return (
    <MobilePageTemplate loading={isLoading} noPadding animateContent={false}>
      {report && (
        <>
          {/* Use new streamlined Consumer Report on mobile */}

          <div id="analysis-report" className="pb-[calc(8rem+env(safe-area-inset-bottom))] overflow-x-hidden break-words min-w-0">
            <ConsumerCosmeticReport
              analysis={report.analysis}
              productName={report.productName}
              imageUrl={report.imageUrl}
            />
          </div>
          
          <ReportActionBar
            reportId={report.analysis.id}
            category="cosmetic"
            reportName={report.productName}
            analysisData={report.analysis}
            captureTargetId="analysis-report"
            imageUrl={report.imageUrl}
            patientId={user?.id}
            showAskMedikno={true}
            cosmeticAnalysisId={report.analysis.id}
            cosmeticContext={{
              ingredients: report.analysis.ingredients || [],
              warnings: report.analysis.warnings || [],
              skinSafetyIndex: report.analysis.skin_safety_index,
              comedogenicRating: report.analysis.comedogenic_rating
            }}
            onRegenerate={handleRegenerate}
            isRegenerating={isRegenerating}
          />
        </>
      )}
    </MobilePageTemplate>
  );
};

export default CosmeticAnalysisReport;
