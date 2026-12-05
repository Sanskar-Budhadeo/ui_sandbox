import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { HairProductReport } from '@/consumer/components/reports/product-analysis/HairProductReport';
import { StandardReportHeader } from '@/consumer/components/reports/shared/ReportHeader';
import { PersonalizationBanner } from '@/consumer/components/reports/shared/PersonalizationBanner';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Profile } from '@/integrations/supabase/types/profile-types';
import { ReportActionBar } from '@/consumer/components/reports/shared/ReportActionBar';

const fetchHairProductReport = async (reportId: string) => {
  console.log('🔍 Fetching hair product report for ID:', reportId);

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
    console.error('Error fetching report:', reportError);
    throw new Error('Failed to fetch report data');
  }

  if (!reportData) {
    throw new Error('Report not found');
  }

  // Check if this is a hair product report (cast needed until types are regenerated)
  if ((reportData.scans.product_category as string) !== 'hair_product') {
    throw new Error(`This is not a hair product report. Category: ${reportData.scans.product_category}`);
  }

  const { data: hairProductData, error: hairProductError } = await supabase
    .from('hair_product_analysis_results')
    .select('*')
    .eq('report_id', reportId)
    .maybeSingle();

  if (hairProductError) {
    console.error('Error fetching hair product analysis:', hairProductError);
  }

  // If no hair_product_analysis_results, we'll use reports table data as fallback
  console.log('Hair product data from hair_product_analysis_results:', hairProductData);
  console.log('Report data from reports table:', reportData);

  const analysis = {
    id: reportData.id,
    created_at: reportData.created_at,
    safety_score: reportData.safety_score || 0,
    authenticity_score: reportData.authenticity_score || 0,
    usage_complexity_score: reportData.usage_complexity_score || 0,
    risk_factor_rating: reportData.risk_factor_rating || 0,
    scalp_compatibility_score: hairProductData?.scalp_compatibility_score || 0,
    hair_type_compatibility_score: hairProductData?.hair_type_compatibility_score || 0,
    chemical_safety_index: hairProductData?.chemical_safety_index || 0,
    protein_moisture_balance_score: hairProductData?.protein_moisture_balance_score || 50,
    ph_level_score: hairProductData?.ph_level_score || 0,
    damage_repair_potential: hairProductData?.damage_repair_potential || 0,
    color_protection_score: hairProductData?.color_protection_score || 0,
    personalized_compatibility_score: hairProductData?.personalized_compatibility_score || null,
    hair_type_match_analysis: hairProductData?.hair_type_match_analysis || null,
    scalp_compatibility_analysis: hairProductData?.scalp_compatibility_analysis || null,
    existing_concerns_alignment: hairProductData?.existing_concerns_alignment || null,
    protein_moisture_balance_recommendation: hairProductData?.protein_moisture_balance_recommendation || null,
    ingredients: reportData.ingredients || [],
    warnings: reportData.warnings || [],
    usage_guidelines: reportData.usage_guidelines || '',
    storage_requirements: reportData.storage_requirements || '',
    hair_type_compatibility: hairProductData?.hair_type_compatibility || {},
    scalp_type_compatibility: hairProductData?.scalp_type_compatibility || {},
    chemical_composition: hairProductData?.chemical_composition || {},
    styling_compatibility: hairProductData?.styling_compatibility || {},
    product_category_type: hairProductData?.product_category_type || 'shampoo',
    extracted_product_name: hairProductData?.extracted_product_name || null,
    plain_english_explanations: hairProductData?.plain_english_explanations || reportData.plain_english_explanations || {},
    personalized_recommendations: hairProductData?.personalized_recommendations || [],
    personalized_warnings: hairProductData?.personalized_warnings || [],
    personalized_usage_tips: hairProductData?.personalized_usage_tips || [],
    expected_results_timeline: hairProductData?.expected_results_timeline || null,
    category: 'hair_product'
  };

  return {
    ...reportData,
    analysis,
    productName: reportData.scans?.product_name || hairProductData?.extracted_product_name || 'Unknown Hair Product',
    imageUrl: reportData.scans?.image_url || null,
    category: 'hair_product'
  };
};

const HairProductAnalysisReport: React.FC = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const { isMobile } = useMobileDetection();
  const { user } = useAuth();

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['hair-product-report', reportId],
    queryFn: () => fetchHairProductReport(reportId!),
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
      if (error) {
        console.error('Error fetching user profile:', error);
        return null;
      }
      return data as Profile;
    },
    enabled: !!user?.id
  });

  if (isLoading) {
    return (
      <div className="min-h-[350px] bg-muted flex items-center justify-center py-12">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading hair product report...</p>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="w-full bg-muted">
        {isMobile ? (
          <>
            <div className="p-4 flex flex-col items-center justify-center min-h-[50vh]">
              <div className="text-center">
                <h2 className="text-xl font-semibold mb-2">Report Not Found</h2>
                <p className="text-muted-foreground mb-4">
                  The hair product analysis report could not be found or loaded.
                </p>
                <Button onClick={() => navigate('/reports')} variant="outline">
                  Back to Reports
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="container mx-auto px-4 py-8">
              <div className="text-center">
                <h2 className="text-xl font-semibold mb-2">Report Not Found</h2>
                <p className="text-muted-foreground mb-4">
                  The hair product analysis report could not be found or loaded.
                </p>
                <Button onClick={() => navigate('/reports')} variant="outline">
                  Back to Reports
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="w-full bg-background print:bg-white">
      <div className="print:hidden">
        
      </div>

      <div className="print:pt-0">
        <div className="print:hidden">
          <StandardReportHeader
            title={report.productName}
            category="hair_product"
            analysisDate={report.analysis.created_at}
            reportId={report.analysis.id}
            imageUrl={report.imageUrl}
          />
        </div>

        <div className="bg-background print:bg-white">
          <div className={`${isMobile ? 'pb-20' : ''} print:pb-0`}>
            <div className="print:hidden">
              <PersonalizationBanner
                profile={userProfile}
                className={`mx-4 ${isMobile ? 'mt-4' : 'mt-6'} mb-6`}
              />
            </div>

            <div id="analysis-report" className="pb-[calc(8rem+env(safe-area-inset-bottom))] overflow-x-hidden break-words min-w-0">
              <HairProductReport
                analysis={report.analysis}
                productName={report.productName}
                imageUrl={report.imageUrl}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="print:hidden">
        <ReportActionBar
          reportId={report.analysis.id}
          category="hair_product"
          reportName={report.productName}
          analysisData={report.analysis}
          captureTargetId="analysis-report"
          imageUrl={report.imageUrl}
          patientId={user?.id}
          showAskMedikno={true}
        />
      </div>
    </div>
  );
};

export default HairProductAnalysisReport;
