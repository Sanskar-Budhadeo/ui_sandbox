/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { MedicineReport } from "@/consumer/components/reports/product-analysis/MedicineReport";
import { ConsumerMedicineReport } from "@/components/reports/consumer/ConsumerMedicineReport";

import { BackButton } from "@/components/reports/BackButton";
import { useToast } from "@/hooks/use-toast";
import { buildDocumentFilename } from '@/lib/reports/documentNaming';
import { format } from "date-fns";
import { Navigation } from "@/components/Navigation";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

// Fetch medicine report with better error handling
const fetchMedicineReport = async (reportId: string) => {
  console.log('Fetching medicine report for ID:', reportId);
  
  // First get the basic report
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

  console.log('Found basic report:', reportData);

  // Check if this is actually a medicine report
  if (reportData.scans.product_category !== 'medicine') {
    throw new Error(`This is not a medicine report. Category: ${reportData.scans.product_category}`);
  }

  // Get medicine-specific analysis (new comprehensive table)
  const { data: medicineSpecific, error: medicineSpecificError } = await supabase
    .from('medicine_specific_analysis')
    .select('*')
    .eq('report_id', reportId)
    .maybeSingle();

  console.log('Medicine specific analysis:', medicineSpecific, 'Error:', medicineSpecificError);

  // Transform product_attributes for medicine reports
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
    console.log('No medicine-specific analysis found, creating from report data');
    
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

  // Transform existing medicine-specific data into MedicineAnalysis shape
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


const ReportDetails = () => {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();
  const [isOpen, setIsOpen] = useState(true);

  const handleClose = () => {
    setIsOpen(false);
    // Just close the dialog like TreatmentPlanPopup does
  };

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['report', reportId],
    queryFn: async () => {
      if (!reportId) throw new Error('Report ID is required');

      console.log('Starting report fetch for ID:', reportId);

      // First, determine the category by checking the basic report
      const { data: basicReport, error: basicError } = await supabase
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
        .maybeSingle();

      console.log('Basic report check:', basicReport, 'Error:', basicError);

      if (basicError || !basicReport) {
        throw new Error('Report not found');
      }

      const category = basicReport.scans.product_category;
      console.log('Report category determined:', category);
      
      if (category === 'medicine') {
        return fetchMedicineReport(reportId);
      }

      // For non-medicine categories, return null — the useEffect redirect will handle navigation
      return null;
    },
    enabled: !!reportId,
  });

  // Handle redirect for cosmetic reports
  React.useEffect(() => {
    if (reportId) {
      // Check if this is a cosmetic report and redirect
      const checkAndRedirect = async () => {
        try {
          const { data: basicReport } = await supabase
            .from('reports')
            .select(`
              scans!inner(
                product_category
              )
            `)
            .eq('id', reportId)
            .maybeSingle();

          const category = basicReport?.scans?.product_category;
          if (category === 'cosmetic') {
            navigate(`/cosmetic-analysis/${reportId}`, { replace: true });
          } else if (category === 'skin') {
            navigate(`/skin-analysis/${reportId}`, { replace: true });
          } else if (category === 'hair') {
            navigate(`/hair-analysis/${reportId}`, { replace: true });
          } else if (category === 'hair_product') {
            navigate(`/hair-product-analysis/${reportId}`, { replace: true });
          }
        } catch (error) {
          console.error('Error checking report category:', error);
        }
      };

      checkAndRedirect();
    }
  }, [reportId, navigate]);

  // Build the report PDF from the on-screen markup. Kept here (rather than a
  // link share) so the patient can hand the actual document to a doctor.
  const buildReportPdf = async () => {
    const printContent = document.getElementById('analysis-report');
    if (!printContent) throw new Error('Could not find report content.');
    const reportDate =
      report && 'created_at' in report ? format(new Date((report as any).created_at), 'yyyy-MM-dd') : 'report';
    const filename = buildDocumentFilename({
      documentType: `Patient ${report?.category || 'Analysis'} Report`,
      patientName: (report as any)?.patient_name ?? null,
      date: reportDate,
    });
    const { generatePdfBlob } = await import('@/utils/pdfGenerator');
    const blob = await generatePdfBlob(printContent, filename);
    if (!blob) throw new Error('Could not generate the PDF.');
    return { blob, filename };
  };

  const handleShare = async () => {
    if (!report) return;
    try {
      toast({ title: 'Preparing PDF', description: 'Your report is being packaged for sharing…' });
      const { blob, filename } = await buildReportPdf();
      const { sharePdfBlob, describePdfShare } = await import('@/lib/reports/savePdfFile');
      const label = `My ${report.category} analysis report`;
      const result = await sharePdfBlob(blob, filename, label, `${label} — Medikno`);
      const message = describePdfShare(result, label);
      if (message) {
        toast({
          title: message.title,
          description: message.description,
          variant: message.failed ? 'destructive' : undefined,
        });
      }
    } catch (error: any) {
      console.error('Share error:', error);
      toast({
        title: 'Share failed',
        description: error?.message || 'Unable to share this report.',
        variant: 'destructive',
      });
    }
  };

  const handleDownload = async () => {
    try {
      toast({ title: 'Generating PDF', description: 'Your report is being prepared for download…' });
      const { blob, filename } = await buildReportPdf();
      const { savePdfBlob, describePdfSave } = await import('@/lib/reports/savePdfFile');
      const result = await savePdfBlob(blob, filename);
      toast({
        title: result.ok ? 'PDF ready' : 'Download failed',
        description: describePdfSave(result, filename),
        variant: result.ok ? undefined : 'destructive',
      });
    } catch (error: any) {
      console.error('PDF generation error:', error);
      toast({
        title: 'Download failed',
        description: error?.message || 'There was an error generating your PDF.',
        variant: 'destructive',
      });
    }
  };


  if (isLoading) {
    return (
      <ConsumerSheet
        open={isOpen}
        onOpenChange={(open) => { if (!open) handleClose(); }}
      >
        <div className="p-8 text-center">
          <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading report...</p>
        </div>
      </ConsumerSheet>
    );
  }

  if (error || !report) {
    console.error('Report loading error:', error);
    return (
      <ConsumerSheet
        open={isOpen}
        onOpenChange={(open) => { if (!open) handleClose(); }}
        title={<span className="text-destructive">Report Not Found</span>}
      >
        <div className="p-4 text-center">
          <p className="text-muted-foreground mb-2">
            {error instanceof Error ? error.message : 'The requested report could not be loaded.'}
          </p>
          <p className="text-xs text-muted-foreground">Report ID: {reportId}</p>
        </div>
      </ConsumerSheet>
    );
  }

  console.log('Rendering report with category:', report.category);
  console.log('Report analysis data:', report.analysis);

  // Only medicine reports should be handled here
  return (
    <div className="w-full bg-background">
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6 flex items-center gap-4">
          <BackButton />
          <h1 className="sr-only">Medicine Analysis Report - {report.scans?.product_name || "Medicine"}</h1>
        </div>
        
        <div id="analysis-report">
          {(() => { const MedReport: any = isMobile ? ConsumerMedicineReport : MedicineReport; return <MedReport
            analysis={report.analysis}
            productName={report.scans?.product_name || 'Medicine'}
            imageUrl={report.scans?.image_url || null}
          />; })()}
        </div>
      </div>
      
      {!isMobile && <Navigation />}
    </div>
  );

  // This should never be reached due to the query function logic, but TypeScript needs this fallback
  return (
    <ConsumerSheet
      open={isOpen}
      onOpenChange={(open) => { if (!open) handleClose(); }}
      title={<span className="text-destructive">Unsupported Report Type</span>}
    >
      <div className="p-4 text-center">
        <p className="text-muted-foreground">This report type is not yet supported.</p>
      </div>
    </ConsumerSheet>
  );
};

export default ReportDetails;
