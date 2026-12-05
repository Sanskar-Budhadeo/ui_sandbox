import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "../hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Navigation } from "@/components/Navigation";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { StandardReportHeader } from "@/consumer/components/reports/shared/ReportHeader";
import { MedicineReport } from "@/consumer/components/reports/product-analysis/MedicineReport";
import { ConsumerMedicineReport } from "@/components/reports/consumer/ConsumerMedicineReport";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { ReportActionBar } from "@/consumer/components/reports/shared/ReportActionBar";

// Fetch medicine report with better error handling
const fetchMedicineReport = async (reportId: string) => {
  console.log('Fetching medicine report for ID:', reportId);
  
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
    console.error('Error fetching basic report:', reportError);
    throw new Error(`Report not found: ${reportError.message}`);
  }

  if (reportData.scans.product_category !== 'medicine') {
    throw new Error(`This is not a medicine report. Category: ${reportData.scans.product_category}`);
  }

  const { data: medicineSpecific, error: medicineSpecificError } = await supabase
    .from('medicine_specific_analysis')
    .select('*')
    .eq('report_id', reportId)
    .maybeSingle();

  const transformMedicineProductAttributes = (attrs: any) => {
    if (!attrs || typeof attrs !== 'object') {
      return { positive: [], negative: [] };
    }
    
    if (Array.isArray(attrs)) {
      return { positive: [], negative: [] };
    }
    
    return {
      positive: Array.isArray(attrs.positive_attributes) ? attrs.positive_attributes : 
                Array.isArray(attrs.positive) ? attrs.positive : [],
      negative: Array.isArray(attrs.negative_attributes) ? attrs.negative_attributes : 
                Array.isArray(attrs.negative) ? attrs.negative : []
    };
  };

  if (!medicineSpecific) {
    const basicMedicineAnalysis = {
      id: reportData.id,
      report_id: reportId,
      safety_score: reportData.safety_score,
      authenticity_score: reportData.authenticity_score,
      usage_complexity_score: reportData.usage_complexity_score,
      risk_factor_rating: reportData.risk_factor_rating,
      ingredients: Array.isArray(reportData.ingredients) ? reportData.ingredients : [],
      warnings: Array.isArray(reportData.warnings) ? reportData.warnings : [],
      usage_guidelines: reportData.usage_guidelines,
      storage_requirements: reportData.storage_requirements,
      created_at: reportData.created_at,
      product_attributes: transformMedicineProductAttributes(reportData.product_attributes),
      expiry_date: null,
      dosage_form: (() => {
        const productName = reportData.scans?.product_name?.toLowerCase() || '';
        if (productName.includes('tablet')) return 'Tablet';
        if (productName.includes('capsule')) return 'Capsule';
        if (productName.includes('syrup') || productName.includes('liquid')) return 'Syrup';
        if (productName.includes('injection')) return 'Injection';
        if (productName.includes('cream') || productName.includes('ointment')) return 'Topical';
        if (productName.includes('drop')) return 'Drops';
        if (productName.includes('spray')) return 'Spray';
        return 'Oral medication';
      })(),
      route_of_administration: (() => {
        const productName = reportData.scans?.product_name?.toLowerCase() || '';
        if (productName.includes('injection')) return 'Injection';
        if (productName.includes('cream') || productName.includes('ointment')) return 'Topical';
        if (productName.includes('eye') || productName.includes('ophthalmic')) return 'Ophthalmic';
        if (productName.includes('nasal')) return 'Nasal';
        return 'Oral';
      })(),
      drug_interactions: [],
      food_restrictions: [],
      counterfeit_indicators: null,
      cost_information: undefined,
      timing_guidance: undefined,
      lifestyle_impact: undefined,
      special_considerations: [],
      comprehensive_drug_interactions: [],
      generic_alternatives: [],
      mechanism_of_action: undefined,
      side_effects: undefined,
      plain_english_explanations: reportData.plain_english_explanations || undefined,
    } as any;

    return {
      ...reportData,
      analysis: basicMedicineAnalysis,
      category: 'medicine' as const
    };
  }

  const transformedMedicineData = {
    id: medicineSpecific.id,
    report_id: reportId,
    safety_score: reportData.safety_score,
    authenticity_score: reportData.authenticity_score,
    usage_complexity_score: reportData.usage_complexity_score,
    risk_factor_rating: reportData.risk_factor_rating,
    ingredients: Array.isArray(reportData.ingredients) ? reportData.ingredients : [],
    warnings: Array.isArray(reportData.warnings) ? reportData.warnings : [],
    usage_guidelines: reportData.usage_guidelines,
    storage_requirements: reportData.storage_requirements,
    created_at: medicineSpecific.created_at || reportData.created_at,
    product_attributes: transformMedicineProductAttributes(reportData.product_attributes),
    expiry_date: medicineSpecific.expiry_date,
    dosage_form: medicineSpecific.dosage_form || undefined,
    route_of_administration: medicineSpecific.route_of_administration || undefined,
    drug_interactions: Array.isArray(medicineSpecific.drug_interactions) ? medicineSpecific.drug_interactions : [],
    food_restrictions: Array.isArray(medicineSpecific.food_restrictions) ? medicineSpecific.food_restrictions : [],
    counterfeit_indicators: medicineSpecific.counterfeit_indicators || undefined,
    cost_information: medicineSpecific.cost_information || undefined,
    timing_guidance: medicineSpecific.timing_guidance || undefined,
    lifestyle_impact: medicineSpecific.lifestyle_impact || undefined,
    comprehensive_drug_interactions: Array.isArray(medicineSpecific.comprehensive_drug_interactions) ? medicineSpecific.comprehensive_drug_interactions : [],
    generic_alternatives: Array.isArray(medicineSpecific.generic_alternatives) ? medicineSpecific.generic_alternatives : [],
    mechanism_of_action: medicineSpecific.mechanism_of_action || undefined,
    side_effects: medicineSpecific.side_effects || undefined,
    special_considerations: Array.isArray(medicineSpecific.special_considerations) ? medicineSpecific.special_considerations : [],
    plain_english_explanations: medicineSpecific.plain_english_explanations || reportData.plain_english_explanations || undefined,
  } as any;

  return {
    ...reportData,
    analysis: transformedMedicineData,
    category: 'medicine' as const
  };
};

const MedicineAnalysisReportPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { reportId } = useParams();
  const { isMobile } = useMobileDetection();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const queryClient = useQueryClient();

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['medicine-report', reportId],
    queryFn: async () => {
      if (!reportId) throw new Error('Report ID is required');
      return fetchMedicineReport(reportId);
    },
    enabled: !!reportId && !!user,
    retry: 1,
  });

  useEffect(() => {
    if (report?.scans?.image_url) {
      setImageUrl(report.scans.image_url);
    }
  }, [report]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Error loading medicine analysis",
        description: "We couldn't load your medicine analysis data. Please try again.",
        variant: "destructive",
      });
    }
  }, [error, toast]);

  useEffect(() => {
    if (reportId && !isLoading && !report && user) {
      toast({
        title: "Medicine Analysis Not Found",
        description: `We couldn't find the medicine analysis with ID: ${reportId}`,
        variant: "destructive",
      });
    }
  }, [reportId, report, isLoading, toast, user]);

  // Handle regenerate analysis
  const handleRegenerate = async () => {
    if (!imageUrl || !report?.scans?.id) {
      toast({
        title: "Cannot regenerate",
        description: "Missing image URL or scan data for regeneration.",
        variant: "destructive"
      });
      return;
    }
    
    setIsRegenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-medicine', {
        body: { 
          scan_id: report.scans.id,
          image_url: imageUrl,
          forceRegenerate: true
        }
      });
      
      if (error) throw error;
      
      toast({
        title: "Analysis Updated",
        description: "The medicine analysis has been refreshed with the latest AI insights.",
      });
      
      // Refetch the report
      queryClient.invalidateQueries({ queryKey: ['medicine-report', reportId] });
      
    } catch (err) {
      console.error('Regenerate error:', err);
      toast({
        title: "Regeneration Failed",
        description: "Could not refresh the analysis. Please try again.",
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
              <div className="grid grid-cols-2 gap-4">
                <div className="h-32 bg-muted rounded"></div>
                <div className="h-32 bg-muted rounded"></div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (!report) {
      return (
        <div className="w-full bg-background">
          <Navigation />
          <div className="text-center py-12">
            <h2 className="text-2xl font-semibold text-foreground mb-2">No Analysis Found</h2>
            <p className="text-muted-foreground">Please complete a medicine analysis first.</p>
            <Button 
              className="mt-4"
              onClick={() => navigate('/scan')}
            >
              Get Medicine Analysis
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full bg-background print:bg-white">
        <div className="print:hidden">
          <Navigation />
        </div>
        
        <div className="print:pt-0 mt-16">
          <StandardReportHeader
            title={report.scans.product_name}
            category="medicine"
            analysisDate={report.analysis.created_at}
            reportId={report.analysis.id}
            imageUrl={imageUrl}
            analysisData={report.analysis}
            patientId={user?.id}
          />
          

          <div id="analysis-report">
            <MedicineReport
              analysis={report.analysis}
              productName={report.scans.product_name}
              imageUrl={imageUrl}
            />
          </div>
        </div>
      </div>
    );
  }

  // Mobile layout with MobilePageTemplate
  if (!report && !isLoading) {
    return (
      <MobilePageTemplate>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-foreground mb-2">No Analysis Found</h2>
          <p className="text-muted-foreground mb-4">Please complete a medicine analysis first.</p>
          <Button onClick={() => navigate('/scan')}>
            Get Medicine Analysis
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
            <ConsumerMedicineReport
              analysis={report.analysis}
              productName={report.scans.product_name}
              imageUrl={imageUrl}
            />
          </div>
          
          <ReportActionBar
            reportId={report.analysis.id}
            category="medicine"
            reportName={report.scans.product_name}
            analysisData={report.analysis}
            captureTargetId="analysis-report"
            imageUrl={imageUrl}
            patientId={user?.id}
            showAskMedikno={true}
            medicineAnalysisId={report.analysis.id}
            medicineContext={{
              ingredients: report.analysis.ingredients || [],
              warnings: report.analysis.warnings || [],
              dosageForm: report.analysis.dosage_form,
              safetyScore: report.analysis.safety_score,
              hasInteractions: (report.analysis.comprehensive_drug_interactions?.length || 0) > 0,
              hasGenerics: (report.analysis.generic_alternatives?.length || 0) > 0
            }}
            onRegenerate={handleRegenerate}
            isRegenerating={isRegenerating}
          />
        </>
      )}
    </MobilePageTemplate>
  );
};

export default MedicineAnalysisReportPage;
