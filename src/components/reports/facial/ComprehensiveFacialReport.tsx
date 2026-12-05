import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Download, Printer, Code2, Database, ExternalLink,
  FileText, Calendar, User, Plus, Brain,
  BarChart3, ClipboardList, ChevronDown, Eye, Loader2, GitCompare
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { safePrint } from '@/lib/print-utils';
import { RadarAnalysisChart } from '../charts/RadarAnalysisChart';

import {
  getNumericValue,
  getStringValue,
  getArrayValue
} from '@/utils/reportUtils';

import {
  extractRegionalData,
  extractSummaryData,
  extractImageQuality,
  type RegionalData
} from '@/utils/facialAnalysisExtractor';

import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { SafeHtml } from '@/components/ui/SafeMarkdown';
import { toast as sonnerToast } from 'sonner';
import { useToast } from '@/components/ui/use-toast';
import { useTreatmentRecommendations } from '@/hooks/useTreatmentRecommendations';
import { useClinicalReport } from '@/hooks/useClinicalReport';
import { TreatmentPlanModal } from '@/components/doctor/TreatmentPlanModal';

// Import new modular components
import {
  ReportHeader,
  OverallScoreCard,
  KeyMetricsGrid,
  RegionalAnalysisCard
} from './components';
import { BiologicalAgeHero } from '@/components/reports/shared/BiologicalAgeHero';
import { useReportPatient } from '@/hooks/useReportPatient';
import { getNumericValue as getNestedNumericValue } from '@/utils/reportUtils';

interface FacialAnalysisData {
  id: string;
  patient_id: string;
  session_id?: string | null;
  forehead_analysis: any;
  right_cheek_analysis: any;
  left_cheek_analysis: any;
  nose_analysis: any;
  chin_analysis: any;
  overall_analysis: any;
  skin_metrics: any;
  severity_scores: any;
  recommendations: string[];
  treatment_suggestions: string[];
  created_at: string;
  forehead_image_url?: string | null;
  right_cheek_image_url?: string | null;
  left_cheek_image_url?: string | null;
  nose_image_url?: string | null;
  chin_image_url?: string | null;
  primary_image_url?: string | null;
  image_metadata?: any;
  // New clinical diagnosis fields
  primary_diagnosis?: any;
  differential_diagnoses?: any[];
  cosmetic_recommendations?: any;
  clinical_assessment?: any;
  triage_level?: string;
  image_quality_score?: number;
}

interface ComprehensiveFacialReportProps {
  analysis: FacialAnalysisData;
}

const getAreaImageUrl = (analysis: FacialAnalysisData, area: string): string | null => {
  const imageMapping: Record<string, string | null | undefined> = {
    'forehead': analysis.forehead_image_url,
    'right_cheek': analysis.right_cheek_image_url,
    'left_cheek': analysis.left_cheek_image_url,
    'nose': analysis.nose_image_url,
    'chin': analysis.chin_image_url
  };
  return imageMapping[area] || null;
};

export const ComprehensiveFacialReport: React.FC<ComprehensiveFacialReportProps> = ({
  analysis
}) => {
  const [activeTab, setActiveTab] = useState('forehead');
  const reportPatient = useReportPatient(analysis);
  const [showClinicalReport, setShowClinicalReport] = useState(false);
  const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
  const [selectedSessionForTreatment, setSelectedSessionForTreatment] = useState<{
    sessionId: string;
    analysisId: string;
  } | null>(null);
  const [sessionData, setSessionData] = useState<any>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [existingTreatmentPlan, setExistingTreatmentPlan] = useState<any>(null);
  const { toast } = useToast();

  const [searchParams] = useSearchParams();
  const patientId = searchParams.get('patientId') || analysis.patient_id;
  const sessionId = searchParams.get('sessionId') || analysis.session_id;
  const doctorId = localStorage.getItem('doctorId') || '';

  // Determine if this is a baseline or follow-up session
  const isFollowUpSession = sessionData?.baseline_session_id !== null && sessionData?.baseline_session_id !== undefined;
  const isBaselineSession = !isFollowUpSession;

  // Function to check for existing treatment plans
  const checkExistingTreatmentPlans = async () => {
    if (!patientId || !sessionId) return;

    try {
      const { data: treatmentPlans } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('session_id', sessionId)
        .eq('approval_status', 'approved')
        .order('created_at', { ascending: false })
        .limit(1);

      if (treatmentPlans && treatmentPlans.length > 0) {
        setExistingTreatmentPlan(treatmentPlans[0]);
      } else {
        setExistingTreatmentPlan(null);
      }
    } catch (error) {
      console.error('Error checking existing treatment plans:', error);
    }
  };
  
  const {
    clinicalReport,
    isLoading: isClinicalReportLoading,
    isGenerating: isGeneratingReport,
    generateClinicalReport,
    viewClinicalReport
  } = useClinicalReport(
    sessionId || undefined,
    analysis.id,
    patientId
  );

  // Fetch session data to determine baseline vs follow-up
  useEffect(() => {
    const fetchSessionData = async () => {
      if (!sessionId) {
        setIsLoadingSession(false);
        return;
      }

      try {
        const { data: session, error } = await supabase
          .from('patient_scan_sessions')
          .select('id, baseline_session_id, session_type, session_date, doctor_id')
          .eq('id', sessionId)
          .single();

        if (error) {
          console.error('Error fetching session data:', error);
        } else {
          setSessionData(session);
        }
      } catch (error) {
        console.error('Error fetching session data:', error);
      } finally {
        setIsLoadingSession(false);
      }
    };

    fetchSessionData();
  }, [sessionId]);

  // Check for existing treatment plan on mount
  useEffect(() => {
    if (patientId && sessionId) {
      console.log('Checking for existing treatment plan for patient:', patientId, 'session:', sessionId);
      checkExistingTreatmentPlans();
    }
  }, [patientId, sessionId]);

  // Debug log for existing treatment plan
  useEffect(() => {
    console.log('Existing treatment plan state updated:', existingTreatmentPlan);
  }, [existingTreatmentPlan]);

  // Handle comparison with baseline
  const [isGeneratingComparison, setIsGeneratingComparison] = useState(false);
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [existingComparison, setExistingComparison] = useState<any>(null);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);

  // Check for existing comparison
  const checkExistingComparison = async () => {
    if (!sessionId || !patientId || !sessionData?.baseline_session_id) return;

    setIsLoadingComparison(true);
    try {
      const { data, error } = await supabase
        .from('ai_analysis_comparisons')
        .select('*')
        .eq('followup_session_id', sessionId)
        .eq('patient_id', patientId)
        .eq('analysis_type', 'skin_facial')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('Error checking existing comparison:', error);
      } else if (data) {
        setExistingComparison(data);
        setComparisonData(data);
      }
    } catch (error) {
      console.error('Error checking existing comparison:', error);
    } finally {
      setIsLoadingComparison(false);
    }
  };

  // Check for existing comparison when session data is loaded
  useEffect(() => {
    if (sessionData && isFollowUpSession) {
      checkExistingComparison();
    }
  }, [sessionData, sessionId, patientId, isFollowUpSession]);

  const handleCompareWithBaseline = async () => {
    if (!sessionData?.baseline_session_id) return;
    
    setIsGeneratingComparison(true);
    try {
      console.log('Generating comparison between baseline and current analysis...');
      
      const { data, error } = await supabase.functions.invoke('generate-progress-comparison', {
        body: {
          patientId,
          doctorId: sessionData.doctor_id || doctorId, // Use session doctor_id, fallback to localStorage
          baselineSessionId: sessionData.baseline_session_id,
          followUpSessionId: sessionId,
          analysisType: 'skin_facial', // Updated to match new unified table
          treatmentTypes: ['dermatological']
        }
      });

      if (error) {
        console.error('Comparison generation error:', error);
        throw new Error(error.message || 'Failed to generate comparison');
      }

      console.log('Comparison generated successfully:', data);
      setComparisonData(data.comparisonData);
      setShowComparisonModal(true);
      
      toast({
        title: "✅ Comparison Generated",
        description: "AI-powered baseline comparison is ready to view",
      });
    } catch (error) {
      console.error('Error generating comparison:', error);
      toast({
        title: "❌ Comparison Failed",
        description: "Unable to generate comparison. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingComparison(false);
    }
  };

  const handleViewComparison = () => {
    if (existingComparison) {
      setComparisonData(existingComparison);
      setShowComparisonModal(true);
    }
  };

  // Extract comprehensive clinical data using the new utility functions
  const summaryData = extractSummaryData(analysis);
  const imageQualityData = extractImageQuality(analysis);
  
  // Extract regional data dynamically from actual analysis
  const regionalData: RegionalData[] = [
    'forehead',
    'right_cheek', 
    'left_cheek',
    'nose',
    'chin'
  ].map(region => extractRegionalData(analysis, region));

  // Calculate overall scores from actual data
  const overallScore = getNumericValue(analysis.overall_analysis, ['overall_health_score', 'health_score'], 74);
  const averageRegionalScore = Math.round(regionalData.reduce((sum, region) => sum + region.healthScore, 0) / regionalData.length);
  
  // Determine skin type and primary concerns from actual data
  const skinType = getStringValue(analysis.overall_analysis, ['skin_type'], 'Normal');
  const primaryConcerns = getArrayValue(analysis.overall_analysis, ['primary_concerns'], []);
  const mostProblematicRegion = regionalData.reduce((lowest, current) => 
    current.healthScore < lowest.healthScore ? current : lowest
  ).title;

  console.log('🔍 Facial Analysis Debug:', {
    overallScore,
    averageRegionalScore,
    skinType,
    primaryConcerns,
    mostProblematicRegion,
    summaryData,
    regionalDataSample: regionalData[0]
  });

  // Extract AI-generated recommendations from both formats
  const recommendations = getArrayValue(analysis.overall_analysis, ['recommendations'], analysis.recommendations || []);
  const cosmeticRecommendations = summaryData.cosmeticRecommendations;
  const treatmentGuidance = summaryData.treatmentGuidance;
  const professionalReferral = summaryData.professionalReferral;
  
  // Calculate aggregate scores from regional data
  const acneScore = Math.round(regionalData.reduce((sum, region) => sum + region.metrics.acneScore.score, 0) / regionalData.length);
  const pigmentationScore = Math.round(regionalData.reduce((sum, region) => sum + (100 - region.metrics.redness.score), 0) / regionalData.length);
  const scarringScore = Math.round(regionalData.reduce((sum, region) => sum + (100 - region.metrics.texture.score), 0) / regionalData.length);
  const agingScore = Math.round(regionalData.reduce((sum, region) => sum + (100 - region.metrics.texture.score), 0) / regionalData.length);
  
  const professionalTreatments = professionalReferral ? [professionalReferral] : [
    'Routine dermatological follow-up as needed'
  ];

  const downloadPDF = async () => {
    try {
      const { printWindowPdf } = await import('@/utils/printWindowPdf');
      const { FacialReportPrint } = await import('@/components/reports/facial/FacialReportPrint');
      const { buildReportFilename } = await import('@/lib/reports/documentNaming');
      
      let patientName = 'Patient';
      let clinicCode = 'MED';

      if (analysis.patient_id) {
        const { data: p } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', analysis.patient_id)
          .maybeSingle();
        if (p?.full_name) patientName = p.full_name;
      }

      if (analysis.session_id) {
        const { data: sess } = await supabase
          .from('patient_scan_sessions')
          .select('clinic_id, clinics(clinic_code, clinic_name)')
          .eq('id', analysis.session_id)
          .maybeSingle();
        const code = (sess as any)?.clinics?.clinic_code;
        if (code) clinicCode = code;
      }

      const filename = buildReportFilename({
        reportType: 'Report',
        clinicCode,
        patientName,
        analysisType: 'Facial',
        date: new Date(analysis.created_at),
      }).replace(/\.pdf$/i, '');

      const element = (
        <FacialReportPrint
          data={analysis as any}
          patientName={patientName}
          created_at={analysis.created_at}
        />
      );

      const success = await printWindowPdf(element, filename);
      if (success) {
        sonnerToast.success("PDF Ready", {
          description: "Use 'Save as PDF' to save your report."
        });
      } else {
        sonnerToast.error("Download Failed", {
          description: "Could not generate PDF. Please try again."
        });
      }
    } catch (error) {
      console.error('PDF generation error:', error);
      sonnerToast.error("Download Failed", {
        description: "There was an error generating your PDF. Please try again."
      });
    }
  };

  const downloadHTML = () => {
    const htmlContent = generateStandaloneHTML();
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `facial-analysis-report-${format(new Date(analysis.created_at), "MMMM-d-yyyy")}.html`;
    a.click();
    URL.revokeObjectURL(url);
    sonnerToast.success("HTML Report Downloaded");
  };

  const downloadJSON = () => {
    const jsonData = JSON.stringify(analysis, null, 2);
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `facial-analysis-data-${format(new Date(analysis.created_at), "MMMM-d-yyyy")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    sonnerToast.success("Analysis Data Downloaded");
  };

  const handlePrint = async () => {
    const reportTitle = `Facial Analysis Report - ${format(new Date(analysis.created_at), "MMMM-d-yyyy")}`;
    await safePrint({
      documentTitle: reportTitle,
      onError: (error) => {
        console.error('Print error:', error);
        sonnerToast.error("Print Failed", {
          description: "Unable to open print preview. Please try again."
        });
      }
    });
  };

  const handleGenerateReport = async () => {
    await generateClinicalReport(analysis, 'Patient');
  };

  const handleViewClinicalReport = () => {
    setShowClinicalReport(true);
  };

  const generateStandaloneHTML = () => {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dermatological Analysis Report</title>
    <style>
        :root {
            --primary-color: #005a9c;
            --secondary-color: #f0f7ff;
            --text-color: #333;
            --border-color: #dee2e6;
            --card-bg: #ffffff;
            --header-bg: #f8f9fa;
            --font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        }
        body { font-family: var(--font-family); background-color: #f4f4f9; color: var(--text-color); margin: 0; padding: 20px; font-size: 14px; }
        .report-container { max-width: 1200px; margin: 0 auto; background: var(--card-bg); border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); overflow: hidden; }
        .report-header { background: var(--header-bg); padding: 20px 30px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; }
        .report-header h1 { color: var(--primary-color); font-size: 24px; margin: 0; }
        .report-meta { text-align: right; font-size: 12px; color: #6c757d; }
        .report-body { padding: 30px; }
        h2 { color: var(--primary-color); border-bottom: 2px solid var(--secondary-color); padding-bottom: 10px; margin-top: 30px; margin-bottom: 20px; font-size: 20px; }
        h2:first-child { margin-top: 0; }
        .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .summary-card { background: var(--secondary-color); border: 1px solid #cce4ff; padding: 15px; border-radius: 6px; text-align: center; }
        .summary-card .label { font-weight: 600; color: var(--primary-color); display: block; margin-bottom: 5px; font-size: 14px; }
        .summary-card .value { font-size: 22px; font-weight: 700; color: #004070; }
        .summary-card .value-small { font-size: 16px; text-transform: capitalize; }
        .tabs { display: flex; border-bottom: 1px solid var(--border-color); margin-bottom: 20px; }
        .tab-button { padding: 10px 20px; cursor: pointer; border: none; background: none; font-size: 16px; font-weight: 500; color: #6c757d; border-bottom: 3px solid transparent; margin-bottom: -1px; transition: all 0.2s ease-in-out; }
        .tab-button.active { color: var(--primary-color); border-bottom-color: var(--primary-color); }
        .tab-content { display: none; }
        .tab-content.active { display: block; }
        .region-analysis-grid { display: grid; grid-template-columns: 300px 1fr; gap: 30px; }
        .region-image-container img { width: 100%; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        .region-image-container .image-caption { font-size: 12px; color: #6c757d; text-align: center; margin-top: 10px; }
        .region-metrics { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
        .metric-group { background: #fdfdff; border: 1px solid #e9e9f0; border-radius: 6px; padding: 15px; }
        .metric-group h4 { margin-top: 0; margin-bottom: 12px; font-size: 15px; color: #555; border-bottom: 1px solid #eee; padding-bottom: 8px; }
        .metric-item { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13px; }
        .metric-item:last-child { margin-bottom: 0; }
        .metric-item .key { font-weight: 600; color: #495057; }
        .metric-item .val { text-align: right; color: #212529; text-transform: capitalize; }
        .recommendation-list { list-style-type: none; padding: 0; }
        .recommendation-list li { background: var(--secondary-color); padding: 12px 15px; margin-bottom: 8px; border-radius: 4px; border-left: 3px solid var(--primary-color); }
        .disclaimer { margin-top: 40px; padding: 15px; background-color: #fffbe6; border: 1px solid #ffe58f; color: #8a6d3b; border-radius: 4px; font-size: 13px; }
        @media (max-width: 992px) { .region-analysis-grid { grid-template-columns: 1fr; } .region-image-container { max-width: 300px; margin: 0 auto 20px auto; } }
        @media (max-width: 768px) { .report-header { flex-direction: column; align-items: flex-start; gap: 15px; } .report-body { padding: 20px; } .region-metrics { grid-template-columns: 1fr; } .tabs { flex-wrap: wrap; } }
    </style>
</head>
<body>

<div class="report-container">
    <header class="report-header">
        <h1>Dermatological Analysis Report</h1>
        <div class="report-meta">
            <div><strong>Patient ID:</strong> ${reportPatient.patientId || 'Not recorded'}</div>
            <div><strong>Session ID:</strong> ${sessionId?.slice(0, 8) || 'N/A'}...</div>
            <div><strong>Date of Analysis:</strong> ${format(new Date(analysis.created_at), 'MMMM dd, yyyy')}</div>
        </div>
    </header>

    <main class="report-body">
        
        <!-- Overall Summary Section -->
        <section id="summary">
            <h2>Overall Assessment & Key Metrics</h2>
            <div class="summary-grid">
                <div class="summary-card">
                    <span class="label">Overall Health Score</span>
                    <span class="value">${overallScore} <span style="font-size:16px;">/ 100</span></span>
                </div>
                <div class="summary-card">
                    <span class="label">Assessed Skin Type</span>
                    <span class="value value-small">${skinType}</span>
                </div>
                <div class="summary-card">
                    <span class="label">Primary Concerns</span>
                    <span class="value value-small">${primaryConcerns.join(', ')}</span>
                </div>
                <div class="summary-card">
                    <span class="label">Most Problematic Region</span>
                    <span class="value value-small">${mostProblematicRegion}</span>
                </div>
            </div>
            <div class="summary-grid">
                <div class="summary-card">
                    <span class="label">Acne Severity</span>
                    <span class="value">${acneScore} <span style="font-size:16px;">/ 10</span></span>
                </div>
                <div class="summary-card">
                    <span class="label">Pigmentation Severity</span>
                    <span class="value">${pigmentationScore} <span style="font-size:16px;">/ 10</span></span>
                </div>
                 <div class="summary-card">
                    <span class="label">Scarring Severity</span>
                    <span class="value">${scarringScore} <span style="font-size:16px;">/ 10</span></span>
                </div>
                 <div class="summary-card">
                    <span class="label">Aging Signs Severity</span>
                    <span class="value">${agingScore} <span style="font-size:16px;">/ 10</span></span>
                </div>
            </div>
        </section>

        <!-- Detailed Regional Analysis -->
        <section id="regional-analysis">
            <h2>Detailed Regional Analysis</h2>
            <div class="tabs">
                ${regionalData.map((region, index) => `
                <button class="tab-button ${index === 0 ? 'active' : ''}" data-tab="${region.id}">${region.title}</button>
                `).join('')}
            </div>

            ${regionalData.map((region, index) => `
            <div id="${region.id}" class="tab-content ${index === 0 ? 'active' : ''}">
                <div class="region-analysis-grid">
                    <div class="region-image-container">
                        ${region.imageUrl ? `<img src="${region.imageUrl}" alt="${region.title} Scan">` : '<div style="width:100%;height:200px;background:#f0f0f0;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#666;">No Image Available</div>'}
                        <p class="image-caption">${region.title} (Health Score: ${region.healthScore})</p>
                    </div>
                    <div class="region-metrics">
                        <div class="metric-group">
                            <h4>Clinical Assessment</h4>
                            <div class="metric-item"><span class="key">Primary Diagnosis:</span><span class="val">${region.metrics.primaryDiagnosis.condition}</span></div>
                            <div class="metric-item"><span class="key">Confidence:</span><span class="val">${region.metrics.primaryDiagnosis.confidence}%</span></div>
                            <div class="metric-item"><span class="key">Rationale:</span><span class="val">${region.metrics.primaryDiagnosis.rationale}</span></div>
                        </div>
                        <div class="metric-group">
                            <h4>Key Metrics</h4>
                            <div class="metric-item"><span class="key">Redness Score:</span><span class="val">${region.metrics.redness.score}/100</span></div>
                            <div class="metric-item"><span class="key">Texture Score:</span><span class="val">${region.metrics.texture.score}/100</span></div>
                            <div class="metric-item"><span class="key">Hydration Score:</span><span class="val">${region.metrics.hydration.score}/100</span></div>
                            <div class="metric-item"><span class="key">Acne Score:</span><span class="val">${region.metrics.acneScore.score}/100</span></div>
                        </div>
                        <div class="metric-group">
                            <h4>Clinical Rationales</h4>
                            <div class="metric-item"><span class="key">Redness:</span><span class="val">${region.metrics.redness.rationale}</span></div>
                            <div class="metric-item"><span class="key">Texture:</span><span class="val">${region.metrics.texture.rationale}</span></div>
                            <div class="metric-item"><span class="key">Hydration:</span><span class="val">${region.metrics.hydration.rationale}</span></div>
                        </div>
                    </div>
                </div>
            </div>
            `).join('')}

        </section>

        <!-- Recommendations -->
        <section id="recommendations">
            <h2>Recommendations & Treatment Plan</h2>
            
            <h4>Suggested Skincare Routine</h4>
            <ul class="recommendation-list">
                ${recommendations.map(rec => `<li>${rec}</li>`).join('')}
            </ul>

            <h4>Suggested Professional Treatments</h4>
            <ul class="recommendation-list">
                ${professionalTreatments.map(treatment => `<li>${treatment}</li>`).join('')}
            </ul>
        </section>
        
        <div class="disclaimer">
            <strong>Disclaimer:</strong> This report is generated based on an automated analysis of digital images. The findings and recommendations are for informational purposes only and do not constitute a medical diagnosis. This information should be used to supplement, not replace, a consultation with a qualified dermatologist who can provide a comprehensive evaluation and personalized treatment plan.
        </div>

    </main>
</div>

<script>
    const tabs = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = document.getElementById(tab.dataset.tab);
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(tc => tc.classList.remove('active'));
            tab.classList.add('active');
            target.classList.add('active');
        });
    });
</script>

</body>
</html>`;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-card"
      id="comprehensive-report"
    >
      {/* Professional Medical Report Layout */}
      <div className="max-w-7xl mx-auto bg-card shadow-lg rounded-lg overflow-hidden print:shadow-none">

        {/* New Modular Report Header with Dynamic Patient Info */}
        <ReportHeader
          patientId={reportPatient.patientId || ''}
          patientAge={reportPatient.patientAge ?? undefined}
          analysisDate={analysis.created_at}
          analysisId={analysis.id}
        />

        {/* Enhanced Actions Bar */}
        <div className="bg-muted/20 px-8 py-6 border-b border-border no-print">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Clinical Actions</h3>
                <p className="text-sm text-muted-foreground">Export reports and generate clinical documentation</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              
              {/* Enhanced Export Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="h-9 gap-2 bg-white/60 border-border/40 hover:bg-white/80">
                    <Download className="w-4 h-4" />
                    Export Report
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={downloadPDF} className="gap-3 py-2">
                    <FileText className="w-4 h-4 text-red-600" />
                    <div>
                      <div className="font-medium">PDF Report</div>
                      <div className="text-xs text-muted-foreground">Professional format</div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={downloadHTML} className="gap-3 py-2">
                    <Code2 className="w-4 h-4 text-blue-600" />
                    <div>
                      <div className="font-medium">HTML Format</div>
                      <div className="text-xs text-muted-foreground">Web compatible</div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={downloadJSON} className="gap-3 py-2">
                    <Database className="w-4 h-4 text-green-600" />
                    <div>
                      <div className="font-medium">Raw Data</div>
                      <div className="text-xs text-muted-foreground">JSON format</div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handlePrint} className="gap-3 py-2">
                    <Printer className="w-4 h-4 text-gray-600" />
                    <div className="font-medium">Print Report</div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Comparison Button - Only show for follow-up sessions */}
              {isFollowUpSession && sessionData?.baseline_session_id && (
                <Button
                  onClick={existingComparison ? handleViewComparison : handleCompareWithBaseline}
                  size="sm"
                  variant="outline"
                  className="h-8"
                  disabled={isLoadingSession || isGeneratingComparison || isLoadingComparison}
                >
                  <GitCompare className="w-4 h-4 mr-1" />
                  {isLoadingComparison ? 'Loading...' : 
                   isGeneratingComparison ? 'Generating...' : 
                   existingComparison ? 'View Comparison' : 'Compare with Baseline'}
                </Button>
              )}

              <Button
                onClick={clinicalReport ? handleViewClinicalReport : handleGenerateReport}
                size="sm"
                variant="secondary"
                className="h-9 gap-2 bg-category-medicine-light text-category-medicine hover:bg-category-medicine hover:text-white"
                disabled={isGeneratingReport || isClinicalReportLoading}
              >
                {isGeneratingReport ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : clinicalReport ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <Brain className="w-4 h-4" />
                )}
                {isGeneratingReport 
                  ? 'Generating Clinical Report...' 
                  : clinicalReport 
                    ? 'View Clinical Report' 
                    : 'Generate Clinical Report'
                }
              </Button>

              {/* Treatment Plan Buttons with Dynamic Text */}
              {existingTreatmentPlan ? (
                <Button
                  onClick={() => {
                    console.log('View Treatment Plan button clicked - opening modal');
                    setSelectedSessionForTreatment({
                      sessionId: sessionId || '',
                      analysisId: analysis.id
                    });
                    setTreatmentModalOpen(true);
                  }}
                  size="sm"
                  variant="default"
                  className="h-8"
                >
                  <Eye className="w-4 h-4 mr-1" />
                  {isFollowUpSession ? 'View Refined Treatment Plan' : 'View Treatment Plan'} ({existingTreatmentPlan.approval_status})
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    console.log('Generate Treatment Plan clicked');
                    setSelectedSessionForTreatment({
                      sessionId: sessionId || '',
                      analysisId: analysis.id
                    });
                    setTreatmentModalOpen(true);
                  }}
                  size="sm"
                  variant="outline"
                  className="h-8"
                  disabled={isLoadingSession}
                >
                  <Brain className="w-4 h-4 mr-1" />
                  {isFollowUpSession 
                    ? 'Refine Treatment Plan' 
                    : 'Generate Treatment Plan'
                  }
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Report Body */}
        <main className="px-8 py-6 print:px-4 print:py-2">

          {/* Hero Summary Dashboard */}
          <section id="summary" className="mb-8 avoid-break-inside">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-foreground mb-3 print:text-2xl">Skin Health Overview</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto print:text-base">
                Comprehensive analysis of facial skin health with detailed regional assessment
              </p>
            </div>

            {/* New Overall Score Card with Dynamic Patient Data */}
            <div className="max-w-2xl mx-auto mb-10">
              <OverallScoreCard
                score={overallScore}
                previousScore={null}
                skinType={skinType}
                primaryConcerns={primaryConcerns}
              />
            </div>

            {/* Biological Age Hero - Prominent position */}
            {analysis.overall_analysis?.biological_age_assessment && (
              <div className="max-w-2xl mx-auto mb-10">
                <BiologicalAgeHero
                  chronologicalAge={reportPatient.patientAge ?? analysis.overall_analysis.biological_age_assessment.chronological_age}
                  biologicalAge={analysis.overall_analysis.biological_age_assessment.biological_skin_age}
                  agingDrivers={analysis.overall_analysis.biological_age_assessment.aging_drivers || []}
                />
              </div>
            )}
            
            {/* New Key Metrics Grid Component */}
            {(() => {
              const hydrationAvg = regionalData.length
                ? Math.round(regionalData.reduce((sum, region) => sum + region.metrics.hydration.score, 0) / regionalData.length)
                : NaN;
              const rednessAvg = regionalData.length
                ? Math.round(regionalData.reduce((sum, region) => sum + region.metrics.redness.score, 0) / regionalData.length)
                : NaN;
              const summaryMetrics = {
                acne: acneScore,
                pigmentation: pigmentationScore,
                texture: scarringScore,
                hydration: hydrationAvg,
                aging: agingScore,
                redness: rednessAvg,
              };
              const radarData = [
                { metric: 'Acne', value: summaryMetrics.acne, fullMark: 100 },
                { metric: 'Pigmentation', value: summaryMetrics.pigmentation, fullMark: 100 },
                { metric: 'Texture', value: summaryMetrics.texture, fullMark: 100 },
                { metric: 'Hydration', value: summaryMetrics.hydration, fullMark: 100 },
                { metric: 'Aging', value: summaryMetrics.aging, fullMark: 100 },
                { metric: 'Redness', value: summaryMetrics.redness, fullMark: 100 },
              ].filter((d) => Number.isFinite(d.value));
              return (
                <>
                  <KeyMetricsGrid metrics={summaryMetrics} className="mb-8" />
                  {radarData.length >= 3 && (
                    <div className="mb-8">
                      <RadarAnalysisChart chartData={radarData} />
                    </div>
                  )}
                </>
              );
            })()}
          </section>

          {/* Clinical Diagnosis Section */}
          <section id="clinical-diagnosis" className="mb-8">
            <h2 className="text-xl font-bold text-primary border-b-2 border-primary/30 pb-3 mb-6">
              Clinical Diagnosis & Assessment
            </h2>
            
            {/* Primary Diagnosis */}
            <div className="bg-card border border-border rounded-lg p-6 mb-6">
              <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center">
                <Brain className="w-5 h-5 mr-2 text-primary" />
                Primary Assessment
              </h3>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <div className="bg-primary/5 border border-primary/20 p-4 rounded-lg">
                    <div className="text-2xl font-bold text-primary mb-2">
                      {summaryData.primaryDiagnosis.condition}
                    </div>
                    <div className="text-sm text-muted-foreground mb-2">
                      Confidence: {summaryData.primaryDiagnosis.confidence}%
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium text-foreground mb-2">Clinical Rationale</h4>
                  <p className="text-sm text-muted-foreground">
                    {summaryData.primaryDiagnosis.rationale}
                  </p>
                </div>
              </div>
            </div>

              {/* Differential Diagnoses */}
              {analysis.differential_diagnoses && analysis.differential_diagnoses.length > 0 && (
                <div className="bg-card border border-border rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-foreground mb-4">
                    Differential Diagnoses
                  </h3>
                  <div className="space-y-4">
                    {analysis.differential_diagnoses.map((diagnosis: any, index: number) => (
                      <div key={index} className="border border-border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium text-foreground">{diagnosis.name}</h4>
                          <span className="text-sm text-primary font-semibold">
                            {diagnosis.confidence_percent}% confidence
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {diagnosis.rationale}
                        </p>
                        {diagnosis.distinguishing_features && (
                          <p className="text-xs text-muted-foreground italic">
                            Key features: {diagnosis.distinguishing_features}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Clinical Assessment Details */}
              {analysis.clinical_assessment && (
                <div className="grid md:grid-cols-3 gap-6">
                  <div className="bg-card border border-border rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-3">Triage Level</h4>
                    <div className={`text-center p-3 rounded-lg ${
                      analysis.triage_level === 'emergency' ? 'bg-red-100 text-red-800' :
                      analysis.triage_level === 'urgent_dermatologist' ? 'bg-orange-100 text-orange-800' :
                      analysis.triage_level === 'routine_dermatologist' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      <div className="font-semibold capitalize">
                        {analysis.triage_level?.replace('_', ' ') || 'Routine'}
                      </div>
                    </div>
                  </div>

                  <div className="bg-card border border-border rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-3">Image Quality</h4>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-primary mb-1">
                        {analysis.image_quality_score || 85}%
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Clinical Utility Score
                      </div>
                    </div>
                  </div>

                  <div className="bg-card border border-border rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-3">Follow-up</h4>
                    {analysis.clinical_assessment.risk_stratification && (
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Biopsy needed:</span>
                          <span className={analysis.clinical_assessment.risk_stratification.biopsy_recommended ? 'text-orange-600' : 'text-green-600'}>
                            {analysis.clinical_assessment.risk_stratification.biopsy_recommended ? 'Yes' : 'No'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Monitoring:</span>
                          <span className={analysis.clinical_assessment.risk_stratification.monitoring_required ? 'text-orange-600' : 'text-green-600'}>
                            {analysis.clinical_assessment.risk_stratification.monitoring_required ? 'Required' : 'Not required'}
                          </span>
                        </div>
                        {analysis.clinical_assessment.risk_stratification.follow_up_timeline_days && (
                          <div className="flex justify-between">
                            <span>Timeline:</span>
                            <span className="text-primary">{analysis.clinical_assessment.risk_stratification.follow_up_timeline_days} days</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
          </section>

          {/* Cosmetic Recommendations Section */}
          {analysis.cosmetic_recommendations && (
            <section id="cosmetic-recommendations" className="mb-8">
              <h2 className="text-xl font-bold text-primary border-b-2 border-primary/30 pb-3 mb-6">
                Cosmetic Improvements & Aesthetic Recommendations
              </h2>

              {/* Unwanted Hair Removal */}
              {analysis.cosmetic_recommendations.unwanted_hair_removal && (
                <div className="bg-card border border-border rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center">
                    <User className="w-5 h-5 mr-2 text-primary" />
                    Unwanted Hair Removal
                  </h3>
                  <div className="grid md:grid-cols-3 gap-6">
                    <div>
                      <h4 className="font-medium text-foreground mb-2">Treatment Areas</h4>
                      <div className="space-y-1">
                        {analysis.cosmetic_recommendations.unwanted_hair_removal.areas_needing_treatment?.map((area: string, index: number) => (
                          <div key={index} className="text-sm text-muted-foreground bg-muted/50 px-2 py-1 rounded">
                            {area}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-2">Recommended Methods</h4>
                      <div className="space-y-1">
                        {analysis.cosmetic_recommendations.unwanted_hair_removal.recommended_methods?.map((method: string, index: number) => (
                          <div key={index} className="text-sm text-muted-foreground bg-primary/5 px-2 py-1 rounded">
                            {method}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-2">Priority Level</h4>
                      <div className={`text-center p-3 rounded-lg ${
                        analysis.cosmetic_recommendations.unwanted_hair_removal.priority_level === 'high' ? 'bg-red-100 text-red-800' :
                        analysis.cosmetic_recommendations.unwanted_hair_removal.priority_level === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        <div className="font-semibold capitalize">
                          {analysis.cosmetic_recommendations.unwanted_hair_removal.priority_level || 'Low'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Aesthetic Treatments */}
              {analysis.cosmetic_recommendations.aesthetic_treatments && analysis.cosmetic_recommendations.aesthetic_treatments.length > 0 && (
                <div className="bg-card border border-border rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center">
                    <BarChart3 className="w-5 h-5 mr-2 text-primary" />
                    Aesthetic Treatments
                  </h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {analysis.cosmetic_recommendations.aesthetic_treatments.map((treatment: any, index: number) => (
                      <div key={index} className="border border-border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium text-foreground">{treatment.treatment_type}</h4>
                          {treatment.professional_required && (
                            <span className="text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded">
                              Professional Required
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          <strong>Target:</strong> {treatment.target_concern}
                        </p>
                        {treatment.expected_timeline && (
                          <p className="text-xs text-muted-foreground">
                            <strong>Timeline:</strong> {treatment.expected_timeline}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Skincare Regimen */}
              {analysis.cosmetic_recommendations.skincare_regimen && (
                <div className="bg-card border border-border rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center">
                    <ClipboardList className="w-5 h-5 mr-2 text-primary" />
                    Enhanced Skincare Regimen
                  </h3>
                  <div className="grid md:grid-cols-3 gap-6">
                    <div>
                      <h4 className="font-medium text-foreground mb-3">Morning Routine</h4>
                      <div className="space-y-2">
                        {analysis.cosmetic_recommendations.skincare_regimen.morning_routine?.map((step: string, index: number) => (
                          <div key={index} className="text-sm text-muted-foreground bg-yellow-50 border-l-4 border-yellow-400 px-3 py-2 rounded">
                            {index + 1}. {step}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-3">Evening Routine</h4>
                      <div className="space-y-2">
                        {analysis.cosmetic_recommendations.skincare_regimen.evening_routine?.map((step: string, index: number) => (
                          <div key={index} className="text-sm text-muted-foreground bg-blue-50 border-l-4 border-blue-400 px-3 py-2 rounded">
                            {index + 1}. {step}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-3">Weekly Treatments</h4>
                      <div className="space-y-2">
                        {analysis.cosmetic_recommendations.skincare_regimen.weekly_treatments?.map((treatment: string, index: number) => (
                          <div key={index} className="text-sm text-muted-foreground bg-green-50 border-l-4 border-green-400 px-3 py-2 rounded">
                            • {treatment}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Detailed Regional Analysis - Improved Grid Layout */}
          <section id="regional-analysis" className="mb-8 avoid-break-inside print:page-break">
            <h2 className="text-xl font-bold text-primary border-b-2 border-primary/30 pb-3 mb-6 print:text-lg">
              Detailed Regional Analysis
            </h2>

            {/* New Regional Analysis Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {regionalData.map((region) => (
                <RegionalAnalysisCard
                  key={region.id}
                  title={region.title}
                  healthScore={region.healthScore}
                  imageUrl={region.imageUrl}
                  metrics={region.metrics}
                  isActive={activeTab === region.id}
                  onClick={() => setActiveTab(region.id)}
                />
              ))}
            </div>
          </section>

          {/* Recommendations */}
          <section id="recommendations" className="mb-8">
            <h2 className="text-xl font-bold text-primary border-b-2 border-primary/30 pb-3 mb-6">
              Recommendations & Treatment Plan
            </h2>
            
            <h4 className="font-semibold text-foreground mb-3">Suggested Skincare Routine</h4>
            <div className="space-y-2 mb-6">
              {recommendations.map((rec, index) => (
                <div key={index} className="bg-primary/5 border-l-4 border-primary p-3 rounded text-sm">
                  {rec}
                </div>
              ))}
            </div>

            <h4 className="font-semibold text-foreground mb-3">Suggested Professional Treatments</h4>
            <div className="space-y-2">
              {professionalTreatments.map((treatment, index) => (
                <div key={index} className="bg-primary/5 border-l-4 border-primary p-3 rounded text-sm">
                  {treatment}
                </div>
              ))}
            </div>
          </section>
          
          {/* AI Disclaimer */}
          <div className="bg-amber-50 border-l-4 border-amber-500 rounded-lg p-4 text-sm">
            <div className="flex items-start gap-3">
              <Brain className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900 mb-2">AI-Generated Report Disclaimer</p>
                <p className="text-amber-800 text-xs leading-relaxed">
                  This report has been generated using artificial intelligence technology and is intended for informational and clinical reference purposes only. 
                  It does not constitute professional medical advice, diagnosis, or treatment. The AI analysis should be used as a supplementary tool to support clinical decision-making. 
                  Always exercise professional medical judgment and consult with qualified healthcare providers for accurate diagnosis and treatment planning. 
                  The accuracy of this report depends on image quality and AI model limitations.
                </p>
              </div>
            </div>
          </div>

          {/* Footer with Medikno Branding */}
          <div className="text-center text-sm text-muted-foreground pt-6 border-t border-border mt-6">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="text-xl font-bold text-foreground">Medikno</span>
            </div>
            <div className="text-xs">Generated: {format(new Date(analysis.created_at), 'MMMM d, yyyy')}</div>
            <div className="mt-2 text-xs text-muted-foreground/60">© {new Date().getFullYear()} Karsun Inno LLP. All rights reserved.</div>
          </div>
        </main>
      </div>

      {/* Full Screen Loading Overlay */}
      {isGeneratingReport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-modal">
          <div className="bg-white rounded-lg p-8 flex flex-col items-center space-y-4">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
            <p className="text-lg font-medium">Generating Clinical Report...</p>
            <p className="text-sm text-muted-foreground text-center">
              Using MediKno LLM to create a comprehensive medical report.<br />
              This may take a few moments.
            </p>
          </div>
        </div>
      )}

      {/* AI Clinical Report Dialog */}
      <Dialog open={showClinicalReport} onOpenChange={setShowClinicalReport}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Brain className="w-5 h-5 mr-2 text-primary" />
              AI-Generated Clinical Report
            </DialogTitle>
          </DialogHeader>
          
          {clinicalReport && (
            <div className="mt-4">
              <SafeHtml 
                content={clinicalReport.report_html} 
                className="prose prose-sm max-w-none dark:prose-invert"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Comparison Modal */}
      <Dialog open={showComparisonModal} onOpenChange={setShowComparisonModal}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitCompare className="w-5 h-5" />
              AI-Powered Baseline Comparison
            </DialogTitle>
          </DialogHeader>
          
          {comparisonData && (
            <div className="space-y-6">
              {/* Summary Section */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold text-lg mb-2">Comparison Summary</h3>
                <p className="text-gray-700">{comparisonData.comparison_summary || 'No summary available'}</p>
                {comparisonData.improvement_score !== undefined && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-medium">Improvement Score:</span>
                    <span className={`px-2 py-1 rounded text-sm font-medium ${
                      comparisonData.improvement_score >= 70 ? 'bg-green-100 text-green-800' :
                      comparisonData.improvement_score >= 40 ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {comparisonData.improvement_score}%
                    </span>
                  </div>
                )}
              </div>

              {/* Key Changes */}
              {comparisonData.key_changes && comparisonData.key_changes.length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">Key Changes Observed</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {comparisonData.key_changes.map((change: string, index: number) => (
                      <div key={index} className="bg-gray-50 p-3 rounded border-l-4 border-blue-400">
                        <p className="text-sm">{change}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recommendations */}
              {comparisonData.recommendations && comparisonData.recommendations.length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">Updated Recommendations</h3>
                  <div className="space-y-2">
                    {comparisonData.recommendations.map((rec: string, index: number) => (
                      <div key={index} className="bg-green-50 p-3 rounded border-l-4 border-green-400">
                        <p className="text-sm">{rec}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Steps */}
              {comparisonData.next_steps && comparisonData.next_steps.length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">Next Steps</h3>
                  <div className="space-y-2">
                    {comparisonData.next_steps.map((step: string, index: number) => (
                      <div key={index} className="bg-purple-50 p-3 rounded border-l-4 border-purple-400">
                        <p className="text-sm">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Treatment Effectiveness */}
              {comparisonData.treatment_effectiveness && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">Treatment Effectiveness</h3>
                  <div className="bg-orange-50 p-4 rounded-lg">
                    <p className="text-sm">{comparisonData.treatment_effectiveness}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Treatment Plan Modal */}
      <TreatmentPlanModal
        open={treatmentModalOpen}
        onOpenChange={setTreatmentModalOpen}
        patientId={patientId}
        analysisId={selectedSessionForTreatment?.analysisId || ''}
        sessionId={selectedSessionForTreatment?.sessionId || ''}
        mode={existingTreatmentPlan ? 'refine' : 'generate'}
        existingTreatmentPlan={existingTreatmentPlan}
        onTreatmentSaved={() => {
          checkExistingTreatmentPlans();
        }}
      />
    </motion.div>
  );
};
