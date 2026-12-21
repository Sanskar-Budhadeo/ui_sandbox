import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { 
  Sparkles, 
  RefreshCw, 
  ChevronDown, 
  ChevronUp,
  CheckCircle,
  ScanLine
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatClinicalSoap, parseClinicalSoap } from '@/lib/clinicalSoapSummary';
import { SelectScanCategoryModal } from '@/components/calendar/SelectScanCategoryModal';
import type { ScanCategory } from '@/components/calendar/utils/scanCategory';

interface AIReportSummaryProps {
  patientId: string;
  caseSheet?: any;
  onApplyToSheet?: (data: {
    diagnosis: string;
    differentials: string[];
    findings: string;
    recommendations: string[];
    aiSummary: string;
    chiefComplaint?: string;
    historyOfPresentIllness?: string;
    treatmentPlan?: string;
    severityAssessment?: string;
  }) => void;
}

interface AnalysisSummary {
  type: 'facial' | 'hair' | 'targeted';
  id: string;
  date: string;
  primaryDiagnosis?: string;
  conditions?: string[];
  severity?: string;
  overallScore?: number;
  keyFindings?: string[];
  region?: string;
  // Rich data for AI prompt
  fullData?: Record<string, any>;
}

export const AIReportSummary: React.FC<AIReportSummaryProps> = ({
  patientId,
  caseSheet,
  onApplyToSheet
}) => {
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([]);
  const [consolidatedSummary, setConsolidatedSummary] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showScanPicker, setShowScanPicker] = useState(false);

  const categoryToParam = (c: ScanCategory): string => {
    if (c === 'hair') return 'hair';
    if (c === 'skin_area') return 'targeted';
    return 'facial';
  };

  const handleStartScan = (cat: ScanCategory) => {
    const url = `/doctor/scan/${categoryToParam(cat)}?patientId=${patientId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setShowScanPicker(false);
  };

  // Filter to today's scans only
  const isToday = (iso: string) => {
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  };
  const todayAnalyses = analyses.filter(a => isToday(a.date));
  const hasTodayScan = todayAnalyses.length > 0;

  useEffect(() => {
    loadAnalyses();
  }, [patientId]);

  const loadAnalyses = async () => {
    try {
      setLoading(true);

      // Fetch facial analyses - ALL clinically relevant columns
      const { data: facialData } = await supabase
        .from('comprehensive_facial_analysis')
        .select(`
          id, created_at, primary_diagnosis, differential_diagnoses, 
          severity_scores, skin_metrics, overall_analysis, clinical_assessment,
          recommendations, treatment_suggestions, cosmetic_recommendations,
          risk_profiling, enhanced_treatment_data, triage_level,
          forehead_analysis, right_cheek_analysis, left_cheek_analysis, 
          nose_analysis, chin_analysis
        `)
        .eq('patient_id', patientId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(3);

      // Fetch hair analyses - ALL clinically relevant columns
      const { data: hairData } = await supabase
        .from('comprehensive_hair_analysis')
        .select(`
          id, created_at, overall_health_score, overall_analysis,
          frontal_analysis, crown_analysis, left_side_analysis, 
          right_side_analysis, back_analysis, macro_analysis
        `)
        .eq('patient_id', patientId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(3);

      // Fetch targeted skin scans (single-region dermatoscope / lesion analyses)
      const { data: targetedData } = await supabase
        .from('targeted_skin_analysis')
        .select(`
          id, created_at, region, primary_diagnosis, diagnosis_name,
          differential_diagnoses, other_possibilities, severity, severity_assessment,
          confidence_score, primary_diagnosis_confidence, icd10_code,
          triage_level, triage_category, lesion_types, recommended_treatments,
          analysis_data, clinical_findings, risk_assessment, recommended_actions
        `)
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(3);


      const summaries: AnalysisSummary[] = [];

      if (facialData) {
        facialData.forEach(a => {
          const diagnosis = a.primary_diagnosis as any;
          const differentials = a.differential_diagnoses as any[];
          const severity = a.severity_scores as any;
          const skinMetrics = a.skin_metrics as any;
          const overallAnalysis = a.overall_analysis as any;
          const clinicalAssessment = a.clinical_assessment as any;
          
          // Extract key findings from zone analyses
          const zoneFindings: string[] = [];
          const zones = {
            forehead: a.forehead_analysis as any,
            right_cheek: a.right_cheek_analysis as any,
            left_cheek: a.left_cheek_analysis as any,
            nose: a.nose_analysis as any,
            chin: a.chin_analysis as any,
          };
          
          Object.entries(zones).forEach(([zone, data]) => {
            if (data?.conditions?.length > 0) {
              zoneFindings.push(`${zone}: ${data.conditions.map((c: any) => c.condition || c).join(', ')}`);
            }
          });

          summaries.push({
            type: 'facial',
            id: a.id,
            date: a.created_at || '',
            primaryDiagnosis: diagnosis?.condition || diagnosis?.diagnosis || overallAnalysis?.primary_condition,
            conditions: differentials?.map((d: any) => d.condition || d.diagnosis).filter(Boolean),
            severity: severity?.overall || clinicalAssessment?.severity || 'Unknown',
            keyFindings: [
              ...(diagnosis?.key_findings || []),
              ...zoneFindings
            ],
            fullData: {
              skinMetrics,
              overallAnalysis,
              clinicalAssessment,
              severityScores: severity,
              recommendations: a.recommendations,
              treatmentSuggestions: a.treatment_suggestions,
              cosmeticRecommendations: a.cosmetic_recommendations,
              riskProfiling: a.risk_profiling,
              enhancedTreatmentData: a.enhanced_treatment_data,
              triageLevel: a.triage_level,
              zoneAnalyses: zones,
            }
          });
        });
      }

      if (hairData) {
        hairData.forEach(a => {
          const overall = a.overall_analysis as any;
          
          // Extract findings from region analyses
          const regionFindings: string[] = [];
          const regions = {
            frontal: a.frontal_analysis as any,
            crown: a.crown_analysis as any,
            left_side: a.left_side_analysis as any,
            right_side: a.right_side_analysis as any,
            back: a.back_analysis as any,
            macro: a.macro_analysis as any,
          };
          
          Object.entries(regions).forEach(([region, data]) => {
            if (data?.summary) regionFindings.push(`${region}: ${data.summary}`);
            if (data?.concerns?.length > 0) regionFindings.push(`${region} concerns: ${data.concerns.join(', ')}`);
          });

          summaries.push({
            type: 'hair',
            id: a.id,
            date: a.created_at || '',
            overallScore: a.overall_health_score || undefined,
            primaryDiagnosis: overall?.primary_diagnosis?.name || overall?.primary_condition || overall?.diagnosis,
            keyFindings: [
              ...(overall?.key_findings || overall?.primary_concerns || []),
              ...regionFindings.slice(0, 5)
            ],
            fullData: {
              overallAnalysis: overall,
              regionAnalyses: regions,
            }
          });
        });
      }

      if (targetedData) {
        targetedData.forEach((a: any) => {
          const analysis = a.analysis_data as any;
          const clinical = a.clinical_findings as any;
          const risk = a.risk_assessment as any;
          const diffs = Array.isArray(a.differential_diagnoses)
            ? (a.differential_diagnoses as any[]).map((d: any) => d?.condition || d?.diagnosis || d).filter(Boolean)
            : [];
          const others = Array.isArray(a.other_possibilities) ? a.other_possibilities : [];

          summaries.push({
            type: 'targeted',
            id: a.id,
            date: a.created_at || '',
            region: a.region || undefined,
            primaryDiagnosis: (typeof a.primary_diagnosis === 'object' && a.primary_diagnosis !== null
              ? (a.primary_diagnosis.name || a.primary_diagnosis.condition || a.primary_diagnosis.diagnosis)
              : a.primary_diagnosis)
              || a.diagnosis_name
              || (typeof analysis?.primary_diagnosis === 'object' && analysis?.primary_diagnosis !== null
                  ? (analysis.primary_diagnosis.name || analysis.primary_diagnosis.condition)
                  : analysis?.primary_diagnosis)
              || undefined,
            conditions: [...diffs, ...others].slice(0, 4),
            severity: a.severity || a.severity_assessment || analysis?.severity || undefined,
            overallScore: typeof a.confidence_score === 'number'
              ? Math.round(a.confidence_score * (a.confidence_score <= 1 ? 100 : 1))
              : (typeof a.primary_diagnosis_confidence === 'number'
                  ? Math.round(a.primary_diagnosis_confidence * (a.primary_diagnosis_confidence <= 1 ? 100 : 1))
                  : undefined),
            keyFindings: [
              ...(Array.isArray(a.lesion_types) ? a.lesion_types.map((l: string) => `Lesion: ${l}`) : []),
              ...(Array.isArray(a.recommended_treatments) ? a.recommended_treatments.slice(0, 3).map((t: string) => `Tx: ${t}`) : []),
              ...(clinical?.key_findings || []),
            ].filter(Boolean).slice(0, 6),
            fullData: {
              region: a.region,
              icd10_code: a.icd10_code,
              triage_level: a.triage_level || a.triage_category,
              analysis_data: analysis,
              clinical_findings: clinical,
              risk_assessment: risk,
              recommended_actions: a.recommended_actions,
            }
          });
        });
      }

      setAnalyses(summaries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    } catch (error) {
      console.error('Error loading analyses:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSummarizeAndApply = async () => {
    setGenerating(true);
    setExpanded(true); // AT-11: show the summary automatically; arrow collapses it
    try {
      // Build rich context for each analysis (today only)
      const analysisContext = todayAnalyses.map(a => {
        const base: Record<string, any> = {
          type: a.type,
          date: a.date,
          diagnosis: a.primaryDiagnosis,
          conditions: a.conditions,
          severity: a.severity,
          score: a.overallScore,
          findings: a.keyFindings,
        };

        // Include full rich data for the AI prompt
        if (a.fullData) {
          if (a.type === 'facial') {
            base.skin_metrics = a.fullData.skinMetrics;
            base.overall_analysis = a.fullData.overallAnalysis;
            base.clinical_assessment = a.fullData.clinicalAssessment;
            base.severity_scores = a.fullData.severityScores;
            base.recommendations = a.fullData.recommendations;
            base.treatment_suggestions = a.fullData.treatmentSuggestions;
            base.cosmetic_recommendations = a.fullData.cosmeticRecommendations;
            base.risk_profiling = a.fullData.riskProfiling;
            base.triage_level = a.fullData.triageLevel;
            base.zone_analyses = a.fullData.zoneAnalyses;
          } else if (a.type === 'hair') {
            base.overall_analysis = a.fullData.overallAnalysis;
            base.region_analyses = a.fullData.regionAnalyses;
          } else if (a.type === 'targeted') {
            base.region = a.fullData.region;
            base.icd10_code = a.fullData.icd10_code;
            base.triage_level = a.fullData.triage_level;
            base.analysis_data = a.fullData.analysis_data;
            base.clinical_findings = a.fullData.clinical_findings;
            base.risk_assessment = a.fullData.risk_assessment;
            base.recommended_actions = a.fullData.recommended_actions;
          }
        }

        return base;
      });

      // Compact case sheet context (notes, prescription, etc.) so we can summarize even without a scan
      const caseSheetContext = caseSheet ? {
        chief_complaint: caseSheet.chief_complaint || '',
        history_of_present_illness: caseSheet.history_of_present_illness || '',
        past_medical_history: caseSheet.past_medical_history || '',
        general_examination: caseSheet.general_examination || '',
        skin_examination: caseSheet.skin_examination || '',
        primary_diagnosis: caseSheet.primary_diagnosis || '',
        differential_diagnoses: caseSheet.differential_diagnoses || [],
        severity_assessment: caseSheet.severity_assessment || '',
        treatment_plan: caseSheet.treatment_plan || '',
        medications_prescribed: caseSheet.medications_prescribed || [],
        investigations_ordered: caseSheet.investigations_ordered || [],
        follow_up_instructions: caseSheet.follow_up_instructions || '',
        scribe_transcript: caseSheet.scribe_transcript || '',
      } : null;

      const scanStatusLine = hasTodayScan
        ? `Today's AI Scan Reports (${todayAnalyses.length}) — use as primary objective data:`
        : `AI Scan: NOT PERFORMED today. Set objective.examination_findings to "Scan not performed — add to analysis" and base the rest of the SOAP note on clinician notes, prescription, and history below.`;

      const soapPrompt = `You are a dermatology clinical assistant generating SOAP notes.

CRITICAL INSTRUCTIONS:
- Only use TODAY's scan data when present. If no scan today, explicitly state "Scan not performed — add to analysis" in objective findings and rely on clinician notes / prescription / history.
- When scans are present: report all skin/hair metrics, aging signs, and quantitative findings (scores, percentages, zone-by-zone).
- Never invent scan numbers when scan is missing.

IMPORTANT: Return ONLY a valid JSON object with this exact structure (no markdown, no code fences):
{
  "subjective": {
    "chief_complaint": "Patient's presenting concern (use case sheet chief_complaint if present).",
    "history_of_present_illness": "Clinical narrative drawn from notes, transcript, and any scan-detected metrics."
  },
  "objective": {
    "examination_findings": "If today's scan present: ALL measurable findings (hydration, elasticity, pore, texture, wrinkle, pigmentation, sebum, density, scalp health, etc.). If no scan today: 'Scan not performed — add to analysis' plus any clinician examination notes.",
    "vital_observations": "Overall condition summary. Zone/region data only if scan exists."
  },
  "assessment": {
    "primary_diagnosis": "Main diagnosis from case sheet or scan; if neither, leave concise based on history.",
    "differential_diagnoses": ["Relevant differentials"],
    "severity": "mild/moderate/severe or 'not assessed'",
    "clinical_reasoning": "Connect notes/prescription/scan to assessment."
  },
  "plan": {
    "treatment_plan": "Evidence-based plan — incorporate existing prescription medications and investigations.",
    "medications_suggested": "Summarize medications_prescribed from the case sheet; add adjuncts only if clearly indicated.",
    "follow_up": "Use follow_up_instructions if present; else suggest a sensible timeline.",
    "lifestyle_advice": "Diet, hydration, sun protection, etc."
  }
}

${scanStatusLine}
${JSON.stringify(analysisContext, null, 2)}

Clinician Case Sheet (notes / prescription / history):
${JSON.stringify(caseSheetContext, null, 2)}`;

      const { data, error } = await supabase.functions.invoke('medikno-assistant', {
        body: { message: soapPrompt }
      });

      if (error) throw error;

      const rawResponse = data?.content || '';
      const aiResponse = formatClinicalSoap(rawResponse);
      setConsolidatedSummary(aiResponse);

      // Try to parse structured SOAP JSON
      let chiefComplaint = '';
      let historyOfPresentIllness = '';
      let diagnosisName = '';
      let allConditions: string[] = [];
      let allFindings: string[] = [];
      let treatmentPlan = '';
      let severityAssessment = '';
      let objectiveFindings = '';

      try {
        const soap = parseClinicalSoap(rawResponse);
        if (!soap) throw new Error('No SOAP JSON found');

        chiefComplaint = soap.subjective?.chief_complaint || '';
        historyOfPresentIllness = soap.subjective?.history_of_present_illness || '';

        objectiveFindings = [
          soap.objective?.examination_findings,
          soap.objective?.vital_observations
        ].filter(Boolean).join('\n\n');

        diagnosisName = soap.assessment?.primary_diagnosis || '';
        allConditions = Array.isArray(soap.assessment?.differential_diagnoses) 
          ? soap.assessment.differential_diagnoses 
          : [];
        severityAssessment = soap.assessment?.severity 
          ? `${soap.assessment.severity}${soap.assessment.clinical_reasoning ? ' — ' + soap.assessment.clinical_reasoning : ''}`
          : '';

        const planParts = [
          soap.plan?.treatment_plan,
          soap.plan?.medications_suggested ? `Medications: ${soap.plan.medications_suggested}` : '',
          soap.plan?.follow_up ? `Follow-up: ${soap.plan.follow_up}` : '',
          soap.plan?.lifestyle_advice ? `Lifestyle: ${soap.plan.lifestyle_advice}` : ''
        ].filter(Boolean);
        treatmentPlan = planParts.join('\n');

        allFindings = objectiveFindings ? [objectiveFindings] : [];
      } catch (parseError) {
        console.warn('Failed to parse SOAP JSON, using fallback:', parseError);
        const latestFacial = todayAnalyses.find(a => a.type === 'facial');
        const latestAnalysis = todayAnalyses[0];
        diagnosisName = latestFacial?.primaryDiagnosis || latestAnalysis?.primaryDiagnosis || '';
        allConditions = todayAnalyses.flatMap(a => a.conditions || []).filter((v, i, arr) => arr.indexOf(v) === i);
        allFindings = todayAnalyses.flatMap(a => a.keyFindings || []).filter((v, i, arr) => arr.indexOf(v) === i);
        chiefComplaint = diagnosisName ? `Patient presents with ${diagnosisName.toLowerCase()}` : '';
        historyOfPresentIllness = allFindings.length > 0 ? `AI Analysis Findings:\n• ${allFindings.join('\n• ')}` : '';
        treatmentPlan = aiResponse;
        severityAssessment = latestFacial?.severity ? `${latestFacial.severity} - Based on AI analysis` : '';
      }

      onApplyToSheet?.({
        diagnosis: diagnosisName,
        differentials: allConditions.slice(0, 5),
        findings: objectiveFindings || allFindings.join('; '),
        recommendations: [],
        aiSummary: aiResponse,
        chiefComplaint,
        historyOfPresentIllness,
        treatmentPlan,
        severityAssessment
      });

      toast.success('Summary generated and applied to case sheet');
    } catch (error: any) {
      toast.error('Failed to generate summary');
      console.error(error);
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="h-9 flex items-center gap-2 px-3 rounded-md border border-border bg-card/60">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-16 ml-auto" />
      </div>
    );
  }

  // Always render — if no scan today, show the "Scan not performed" banner.

  // Score band → semantic token
  const scoreTone = (s?: number) => {
    if (s === undefined) return 'border-border text-muted-foreground bg-muted/30';
    if (s >= 85) return 'border-scoring-excellent/40 text-scoring-excellent bg-scoring-excellent/10';
    if (s >= 70) return 'border-scoring-good/40 text-scoring-good bg-scoring-good/10';
    if (s >= 50) return 'border-scoring-average/40 text-scoring-average bg-scoring-average/10';
    if (s >= 30) return 'border-scoring-poor/40 text-scoring-poor bg-scoring-poor/10';
    return 'border-scoring-critical/40 text-scoring-critical bg-scoring-critical/10';
  };

  return (
    <div className={cn('rounded-xl border', hasTodayScan ? 'border-teal-200/80 bg-teal-50/40 dark:border-teal-800/60 dark:bg-teal-950/20' : 'border-border/70 bg-card')}>
      {/* Slim strip */}
      <div className="min-h-[42px] flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 flex-1 min-w-0 text-left"
        >
          <Sparkles className={cn('h-3.5 w-3.5 shrink-0', hasTodayScan ? 'text-teal-700 dark:text-teal-400' : 'text-muted-foreground')} />
          <span className="text-xs font-semibold whitespace-nowrap">AI Scan Analysis</span>
          {hasTodayScan ? (
            <>
              <Badge variant="secondary" className="text-[10px] h-4 px-1.5 shrink-0">
                Today · {todayAnalyses.length}
              </Badge>
              <div className="flex gap-1 overflow-x-auto scrollbar-none min-w-0">
                {todayAnalyses.slice(0, 4).map((a) => (
                  <span
                    key={a.id}
                    className={cn(
                      'inline-flex items-center gap-1 h-5 px-1.5 rounded-full border text-[10px] font-medium capitalize shrink-0',
                      scoreTone(a.overallScore),
                    )}
                  >
                    <span>{a.type}</span>
                    {a.overallScore !== undefined && (
                      <span className="font-semibold tabular-nums">{a.overallScore}%</span>
                    )}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <span className="text-xs text-muted-foreground truncate">
              No scan recorded today
            </span>
          )}
        </button>
        {!hasTodayScan && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs shrink-0"
            onClick={() => setShowScanPicker(true)}
          >
            <ScanLine className="h-3 w-3 mr-1" />
            New Scan
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2.5 text-xs shrink-0 border-teal-200/80 text-teal-800 hover:bg-teal-50 dark:border-teal-800 dark:text-teal-200"
          onClick={handleSummarizeAndApply}
          disabled={generating}
        >
          {generating ? (
            <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
          ) : (
            <Sparkles className="h-3 w-3 mr-1" />
          )}
          {generating ? 'Generating' : 'Summarize & Apply'}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </Button>
      </div>

      {/* Expanded detail panel */}
      {expanded && (
        <div className="border-t border-primary/15 p-3 space-y-3">
          <div className="grid gap-2">
            {todayAnalyses.slice(0, 3).map((analysis) => (
              <div key={analysis.id} className="p-2 rounded-md bg-background border text-sm">
                <div className="flex items-center justify-between mb-1">
                  <Badge variant={analysis.type === 'facial' ? 'default' : analysis.type === 'targeted' ? 'outline' : 'secondary'} className="text-xs capitalize">
                    {analysis.type === 'targeted' && analysis.region ? `Targeted • ${analysis.region}` : analysis.type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(analysis.date).toLocaleDateString()}
                  </span>
                </div>
                {analysis.primaryDiagnosis && (
                  <p className="font-medium">{analysis.primaryDiagnosis}</p>
                )}
                {analysis.overallScore !== undefined && (
                  <p className="text-muted-foreground">
                    Health Score: <span className="font-medium">{analysis.overallScore}%</span>
                  </p>
                )}
                {analysis.conditions && analysis.conditions.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Also: {analysis.conditions.slice(0, 2).join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>

          {consolidatedSummary && (
            <div className="p-3 rounded-md bg-background border border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">AI Summary</span>
              </div>
              <ScrollArea className="h-40 pr-3">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {consolidatedSummary}
                </p>
              </ScrollArea>
            </div>
          )}
        </div>
      )}

      <SelectScanCategoryModal
        open={showScanPicker}
        onOpenChange={setShowScanPicker}
        onSelect={handleStartScan}
      />
    </div>
  );
};
