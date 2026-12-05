import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Target, Calendar, Pill, Stethoscope, Lightbulb, Plus, X, User, CheckCircle, Edit2, FlaskConical } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { PrescriptionGenerator } from './PrescriptionGenerator';
import { format } from 'date-fns';

// Helper function to parse duration strings like "6-12 months" or "8 weeks" to weeks
const parseDurationToWeeks = (duration: string | undefined): number => {
  if (!duration) return 0;
  
  const lower = duration.toLowerCase();
  
  // Extract the first number from the string
  const match = lower.match(/(\d+)/);
  if (!match) return 0;
  
  const num = parseInt(match[1]);
  
  // Check if it's in months and convert to weeks (4 weeks per month)
  if (lower.includes('month')) {
    return num * 4;
  }
  
  // Otherwise assume it's already in weeks
  return num;
};

interface LabInvestigation {
  testName: string;
  category: string;
  priority: string;
  clinicalReason: string;
  includeInOrder: boolean;
}

interface TreatmentPlan {
  treatmentGoals: string[];
  medications: Array<{
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
  }>;
  procedures: Array<{
    name: string;
    frequency: string;
    description: string;
  }>;
  labInvestigations: LabInvestigation[];
  lifestyleChanges: string[];
  durationWeeks: number;
  followUpSchedule: {
    initialFollowUp: string;
    regularFollowUps: string;
    totalDuration: string;
  };
  specialInstructions: string;
  refinementRationale?: {
    improvementAnalysis?: string;
    keyChangesObserved?: string;
    treatmentEffectiveness?: string;
    reasonsForChange?: string;
    expectedBenefits?: string;
  };
  changeSummary?: {
    medicationsChanged?: string;
    proceduresModified?: string;
    lifestyleAdjustments?: string;
    followUpAdjustments?: string;
  };
  comparisonContext?: {
    improvementScore?: number;
    keyFindings?: string;
    recommendations?: string;
  };
}

interface TreatmentPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  analysisId: string | null;
  sessionId: string | null;
  mode: 'generate' | 'view' | 'refine';
  existingTreatmentPlan?: any;
  onTreatmentSaved?: () => void;
  comparisonData?: any;
  baselineSessionId?: string;
  doctorId?: string;
}

export const TreatmentPlanModal: React.FC<TreatmentPlanModalProps> = ({
  open,
  onOpenChange,
  patientId,
  analysisId,
  sessionId,
  mode,
  existingTreatmentPlan,
  onTreatmentSaved,
  comparisonData,
  baselineSessionId,
  doctorId
}) => {
  console.log('TreatmentPlanModal opened with mode:', mode, 'existingTreatmentPlan:', existingTreatmentPlan);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [treatmentPlan, setTreatmentPlan] = useState<TreatmentPlan | null>(null);
  const [savedTreatmentPlanId, setSavedTreatmentPlanId] = useState<string | null>(null);
  const [patientName, setPatientName] = useState<string>('Loading...');
  const [reportDate, setReportDate] = useState<string>('');
  const [reportType, setReportType] = useState<string>('');
  const [isLoadingPatientData, setIsLoadingPatientData] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('');
  const { toast } = useToast();

  const generateTreatmentPlan = async () => {
    setIsGenerating(true);
    try {
      console.log('Generating treatment plan with sessionId:', sessionId, 'analysisId:', analysisId);
      
      if (mode === 'refine') {
        // For refine mode, call the refine-treatment-plan edge function
        if (!comparisonData?.id || !doctorId || !baselineSessionId) {
          console.warn('Missing required data for treatment refinement, falling back to generate mode');
          // Fall back to generate mode if refine data is missing
          const { data, error } = await supabase.functions.invoke('generate-treatment-recommendations', {
            body: {
              analysisId,
              patientId,
              sessionId
            }
          });

          if (error) throw error;

          if (data.success) {
            setTreatmentPlan(data.treatmentPlan);
            toast({
              title: "Treatment Plan Generated",
              description: "Generated a new treatment plan (refinement data not available).",
            });
          } else {
            throw new Error(data.error || 'Failed to generate treatment plan');
          }
          return;
        }

        const { data, error } = await supabase.functions.invoke('refine-treatment-plan', {
          body: {
            comparisonId: comparisonData.id,
            doctorId,
            patientId,
            sessionId: baselineSessionId,
            treatmentType: 'facial'
          }
        });

        if (error) throw error;

        if (data.success && data.refinedTreatment) {
          console.log('Refined treatment response:', data.refinedTreatment)
          // Transform the refined treatment data to the modal format
          const refinedData = data.refinedTreatment.suggested_treatments;
          const transformedPlan: TreatmentPlan = {
            treatmentGoals: [
              ...(refinedData.aiRecommendations?.treatmentGoals?.shortTerm || []),
              ...(refinedData.aiRecommendations?.treatmentGoals?.longTerm || [])
            ].filter(Boolean).length > 0 ? [
              ...(refinedData.aiRecommendations?.treatmentGoals?.shortTerm || []),
              ...(refinedData.aiRecommendations?.treatmentGoals?.longTerm || [])
            ].filter(Boolean) : [''],
            medications: Array.isArray(refinedData.aiRecommendations?.treatmentPlan?.medications) ? 
                        refinedData.aiRecommendations.treatmentPlan.medications : [],
            procedures: Array.isArray(refinedData.aiRecommendations?.treatmentPlan?.procedures) ? 
                       refinedData.aiRecommendations.treatmentPlan.procedures : [],
            labInvestigations: Array.isArray(refinedData.aiRecommendations?.investigations) ?
              refinedData.aiRecommendations.investigations.map((inv: any) => ({
                testName: inv.test_name || inv.testName || '',
                category: inv.category || '',
                priority: inv.priority || 'routine',
                clinicalReason: inv.clinical_reason || inv.clinicalReason || '',
                includeInOrder: true,
              })) : [],
            lifestyleChanges: Array.isArray(refinedData.aiRecommendations?.treatmentPlan?.immediateActions) ? 
                             (refinedData.aiRecommendations.treatmentPlan.immediateActions.length > 0 ? 
                              refinedData.aiRecommendations.treatmentPlan.immediateActions : ['']) : [''],
            durationWeeks: parseDurationToWeeks(refinedData.aiRecommendations?.estimatedDuration) || 12,
            followUpSchedule: refinedData.aiRecommendations?.treatmentPlan?.followUpSchedule || {
              initialFollowUp: '2 weeks',
              regularFollowUps: '4 weeks',
              totalDuration: '3 months'
            },
            specialInstructions: refinedData.aiRecommendations?.rationale || '',
            refinementRationale: refinedData.refinementRationale,
            changeSummary: refinedData.changeSummary,
            comparisonContext: refinedData.comparisonContext
          };

          console.log('Transformed treatment plan:', transformedPlan)
          setTreatmentPlan(transformedPlan);
          toast({
            title: "Refined Treatment Plan Generated",
            description: "AI has generated a refined treatment plan based on the comparison analysis.",
          });
        } else {
          throw new Error(data.error || 'Failed to generate refined treatment plan');
        }
      } else {
        // Original generate mode
        const { data, error } = await supabase.functions.invoke('generate-treatment-recommendations', {
          body: {
            analysisId,
            patientId,
            sessionId
          }
        });

        if (error) throw error;

        if (data.success) {
          console.log('Raw treatment plan data:', data.treatmentPlan);
          console.log('Medications array:', data.treatmentPlan?.medications);
          console.log('Procedures array:', data.treatmentPlan?.procedures);
          console.log('Cosmetic procedures array:', data.treatmentPlan?.cosmetic_procedures);
          
          // Transform comprehensive medical treatment plan to UI format
          const rawPlan = data.treatmentPlan;
          
          if (rawPlan && typeof rawPlan === 'object') {
            const transformedPlan: TreatmentPlan = {
              treatmentGoals: Array.isArray(rawPlan.treatment_goals) ? 
                rawPlan.treatment_goals.filter(Boolean) : 
                ['Improve overall skin health', 'Address primary concerns'],
              medications: Array.isArray(rawPlan.medications) && rawPlan.medications.length > 0 ? 
                rawPlan.medications.map((med: any) => ({
                  name: med.medication_name || `${med.generic_name || ''} (${med.brand_examples?.join(', ') || ''})`.trim(),
                  dosage: med.dosage || `${med.strength || ''} ${med.dose || ''}`.trim(),
                  frequency: med.frequency || '',
                  duration: med.duration || ''
                })) : [],
              procedures: (() => {
                const allProcedures = [
                  ...(Array.isArray(rawPlan.procedures) ? rawPlan.procedures : []),
                  ...(Array.isArray(rawPlan.cosmetic_procedures) ? rawPlan.cosmetic_procedures : [])
                ];
                return allProcedures.map((proc: any) => ({
                  name: proc.procedure_name || '',
                  frequency: proc.frequency || '',
                  description: proc.indication || proc.technique_parameters || ''
                }));
              })(),
              labInvestigations: Array.isArray(rawPlan.investigations) ?
                rawPlan.investigations.map((inv: any) => ({
                  testName: inv.test_name || inv.testName || (typeof inv === 'string' ? inv : ''),
                  category: inv.category || 'general',
                  priority: inv.priority || 'routine',
                  clinicalReason: inv.clinical_reason || inv.clinicalReason || inv.indication || '',
                  includeInOrder: true,
                })) : [],
              lifestyleChanges: (() => {
                const lifestyle = [
                  ...(Array.isArray(rawPlan.immediate_actions) ? rawPlan.immediate_actions : []),
                  ...(Array.isArray(rawPlan.adjunctive_care) ? rawPlan.adjunctive_care : []),
                  ...(Array.isArray(rawPlan.counseling_points) ? rawPlan.counseling_points : [])
                ].filter(Boolean);
                return lifestyle.length > 0 ? lifestyle : ['Follow prescribed skincare routine', 'Maintain healthy lifestyle'];
              })(),
              durationWeeks: parseDurationToWeeks(rawPlan.overall_duration) || 12,
              followUpSchedule: {
                initialFollowUp: rawPlan.follow_up_plan?.first_follow_up || rawPlan.follow_up_plan?.initial_follow_up || '2 weeks',
                regularFollowUps: rawPlan.follow_up_plan?.subsequent_follow_ups || rawPlan.follow_up_plan?.routine_follow_ups || '4 weeks',
                totalDuration: rawPlan.follow_up_plan?.monitoring_schedule || rawPlan.overall_duration || '3 months'
              },
              specialInstructions: [
                rawPlan.safety_considerations?.emergency_instructions?.join('; ') || '',
                rawPlan.notes_for_doctor?.clinical_pearls?.join('; ') || '',
                typeof rawPlan.safety_considerations === 'string' ? rawPlan.safety_considerations : '',
                typeof rawPlan.notes_for_doctor === 'string' ? rawPlan.notes_for_doctor : ''
              ].filter(Boolean).join('\n\n') || 'Follow medical guidance and monitor for any adverse reactions'
            };

            console.log('Transformed treatment plan:', transformedPlan);
            setTreatmentPlan(transformedPlan);
          } else {
            // Fallback to original format
            setTreatmentPlan(data.treatmentPlan);
          }
          
          toast({
            title: "Treatment Plan Generated",
            description: "AI has generated a comprehensive treatment plan for review.",
          });
        } else {
          throw new Error(data.error || 'Failed to generate treatment plan');
        }
      }
    } catch (error) {
      console.error('Error generating treatment plan:', error);
      toast({
        title: "Generation Failed",
        description: `Failed to ${mode === 'refine' ? 'refine' : 'generate'} treatment plan. Please try again.`,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const saveTreatmentPlan = async () => {
    if (!treatmentPlan) return;

    setIsSaving(true);
    try {
      const user = await supabase.auth.getUser();
      if (!user.data.user) throw new Error('Not authenticated');

      // For manual plans, we need to get the latest scan for this patient
      let finalSessionId = sessionId;
      if (sessionId === 'manual') {
        // Get the most recent scan for this patient to associate the plan with
        const { data: recentScans, error: scanError } = await supabase
          .from('scans')
          .select('id, product_name, created_at')
          .eq('user_id', patientId)
          .order('created_at', { ascending: false })
          .limit(1);

        if (scanError) {
          console.error('Error fetching recent scans:', scanError);
        } else if (recentScans && recentScans.length > 0) {
          finalSessionId = recentScans[0].id;
          console.log('Associating manual plan with scan:', recentScans[0]);
        }
      }

      // Check for existing pending/draft treatment for this session
      let existingTreatmentId = null;
      if (finalSessionId && finalSessionId !== 'manual') {
        const { data: existingTreatment } = await supabase
          .from('treatment_suggestions')
          .select('id')
          .eq('session_id', finalSessionId)
          .in('approval_status', ['pending', 'draft'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        existingTreatmentId = existingTreatment?.id;
        console.log('Existing treatment check:', { existingTreatmentId, sessionId: finalSessionId });
      }

      // Determine treatment_context from analysisId or reportType
      let treatmentContext = 'baseline';
      if (reportType) {
        treatmentContext = reportType === 'skin' ? 'targeted' : reportType;
      } else if (analysisId) {
        // Try to infer from analysis tables
        const { data: facialAnalysis } = await supabase
          .from('comprehensive_facial_analysis')
          .select('id')
          .eq('id', analysisId)
          .maybeSingle();
        
        if (facialAnalysis) {
          treatmentContext = 'facial';
        } else {
          const { data: hairAnalysis } = await supabase
            .from('comprehensive_hair_analysis')
            .select('id')
            .eq('id', analysisId)
            .maybeSingle();
          
          if (hairAnalysis) {
            treatmentContext = 'hair';
          } else {
            const { data: skinAnalysis } = await supabase
              .from('targeted_skin_analysis')
              .select('id')
              .eq('id', analysisId)
              .maybeSingle();
            
            if (skinAnalysis) {
              treatmentContext = 'targeted';
            }
          }
        }
      }

      const treatmentData = {
        patient_id: patientId,
        doctor_id: user.data.user.id,
        session_id: finalSessionId === 'manual' ? null : (finalSessionId || null),
        baseline_session_id: finalSessionId === 'manual' ? null : (finalSessionId || null),
        treatment_context: treatmentContext,
        treatment_type: sessionId === 'manual' ? 'manual_plan' : treatmentContext,
        suggested_treatments: {
          goals: treatmentPlan.treatmentGoals,
          medications: treatmentPlan.medications,
          procedures: treatmentPlan.procedures,
          labInvestigations: treatmentPlan.labInvestigations.map(l => ({
            testName: l.testName, category: l.category, priority: l.priority,
            clinicalReason: l.clinicalReason, includeInOrder: l.includeInOrder,
          })),
          lifestyleChanges: treatmentPlan.lifestyleChanges,
          specialInstructions: treatmentPlan.specialInstructions,
          analysisId: sessionId === 'manual' ? 'manual' : analysisId
        } as any,
        doctor_approved_treatments: {
          goals: treatmentPlan.treatmentGoals,
          medications: treatmentPlan.medications,
          procedures: treatmentPlan.procedures,
          labInvestigations: treatmentPlan.labInvestigations.map(l => ({
            testName: l.testName, category: l.category, priority: l.priority,
            clinicalReason: l.clinicalReason, includeInOrder: l.includeInOrder,
          })),
          lifestyleChanges: treatmentPlan.lifestyleChanges,
          specialInstructions: treatmentPlan.specialInstructions,
          analysisId: sessionId === 'manual' ? 'manual' : analysisId
        } as any,
        duration_weeks: treatmentPlan.durationWeeks,
        plan_details: treatmentPlan.followUpSchedule,
        approval_status: 'approved',
        ai_provider: 'gemini-clinical'
      };

      let savedPlan;
      if (existingTreatmentId) {
        // UPDATE existing treatment
        const { data, error } = await supabase
          .from('treatment_suggestions')
          .update(treatmentData)
          .eq('id', existingTreatmentId)
          .select()
          .single();
        
        if (error) throw error;
        savedPlan = data;
        console.log('Updated existing treatment:', existingTreatmentId);
      } else {
        // INSERT new treatment
        const { data, error } = await supabase
          .from('treatment_suggestions')
          .insert(treatmentData)
          .select()
          .single();
        
        if (error) throw error;
        savedPlan = data;
        console.log('Inserted new treatment');
      }
      
      if (savedPlan) {
        setSavedTreatmentPlanId(savedPlan.id);
      }

      // Mark session as completed if we have sessionId and it's not manual
      if (sessionId && sessionId !== 'manual') {
        await supabase
          .from('patient_scan_sessions')
          .update({
            session_status: 'completed',
            updated_at: new Date().toISOString()
          })
          .eq('id', sessionId);
      }

      // Auto-create lab orders for included investigations
      const includedLabs = treatmentPlan.labInvestigations.filter(l => l.includeInOrder && l.testName);
      if (includedLabs.length > 0) {
        try {
          // Get doctor's clinic
          const { data: doctorProfile } = await supabase
            .from('doctor_profiles')
            .select('clinic_id')
            .eq('user_id', user.data.user.id)
            .maybeSingle();

          const labOrders = includedLabs.map(lab => ({
            doctor_id: user.data.user.id,
            patient_id: patientId,
            clinic_id: doctorProfile?.clinic_id || null,
            test_name: lab.testName,
            test_category: lab.category,
            priority: lab.priority,
            clinical_notes: lab.clinicalReason,
            status: 'pending',
            order_number: `LAB-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
          }));

          const { error: labError } = await supabase
            .from('lab_test_orders')
            .insert(labOrders as any);

          if (labError) {
            console.error('Error creating lab orders:', labError);
          } else {
            toast({
              title: `${includedLabs.length} Lab Order(s) Created`,
              description: "Lab orders have been created from the treatment plan.",
            });
          }
        } catch (labErr) {
          console.error('Error creating lab orders from treatment plan:', labErr);
        }
      }

      toast({
        title: "Treatment Plan Saved",
        description: "Treatment plan has been successfully saved and approved.",
      });

      onTreatmentSaved?.();
      // Don't auto-close if onTreatmentSaved is provided - let parent handle closing
      if (!onTreatmentSaved) {
        onOpenChange(false);
      }
    } catch (error) {
      console.error('Error saving treatment plan:', error);
      toast({
        title: "Save Failed",
        description: "Failed to save treatment plan. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const updateTreatmentGoals = (index: number, value: string) => {
    if (!treatmentPlan) return;
    const newGoals = [...treatmentPlan.treatmentGoals];
    newGoals[index] = value;
    setTreatmentPlan({ ...treatmentPlan, treatmentGoals: newGoals });
  };

  const addTreatmentGoal = () => {
    if (!treatmentPlan) return;
    setTreatmentPlan({
      ...treatmentPlan,
      treatmentGoals: [...treatmentPlan.treatmentGoals, ""]
    });
  };

  const removeTreatmentGoal = (index: number) => {
    if (!treatmentPlan) return;
    const newGoals = treatmentPlan.treatmentGoals.filter((_, i) => i !== index);
    setTreatmentPlan({ ...treatmentPlan, treatmentGoals: newGoals });
  };

  const updateLifestyleChange = (index: number, value: string) => {
    if (!treatmentPlan) return;
    const newChanges = [...treatmentPlan.lifestyleChanges];
    newChanges[index] = value;
    setTreatmentPlan({ ...treatmentPlan, lifestyleChanges: newChanges });
  };

  const addLifestyleChange = () => {
    if (!treatmentPlan) return;
    setTreatmentPlan({
      ...treatmentPlan,
      lifestyleChanges: [...treatmentPlan.lifestyleChanges, ""]
    });
  };

  const removeLifestyleChange = (index: number) => {
    if (!treatmentPlan) return;
    const newChanges = treatmentPlan.lifestyleChanges.filter((_, i) => i !== index);
    setTreatmentPlan({ ...treatmentPlan, lifestyleChanges: newChanges });
  };

  const addMedication = () => {
    if (!treatmentPlan) return;
    setTreatmentPlan({
      ...treatmentPlan,
      medications: [
        ...treatmentPlan.medications,
        { name: "", dosage: "", frequency: "", duration: "" }
      ]
    });
  };

  const removeMedication = (index: number) => {
    if (!treatmentPlan) return;
    const newMeds = treatmentPlan.medications.filter((_, i) => i !== index);
    setTreatmentPlan({ ...treatmentPlan, medications: newMeds });
  };

  const addProcedure = () => {
    if (!treatmentPlan) return;
    setTreatmentPlan({
      ...treatmentPlan,
      procedures: [
        ...treatmentPlan.procedures,
        { name: "", frequency: "", description: "" }
      ]
    });
  };

  const removeProcedure = (index: number) => {
    if (!treatmentPlan) return;
    const newProcs = treatmentPlan.procedures.filter((_, i) => i !== index);
    setTreatmentPlan({ ...treatmentPlan, procedures: newProcs });
  };

  const addLabInvestigation = () => {
    if (!treatmentPlan) return;
    setTreatmentPlan({
      ...treatmentPlan,
      labInvestigations: [
        ...treatmentPlan.labInvestigations,
        { testName: '', category: '', priority: 'routine', clinicalReason: '', includeInOrder: true }
      ]
    });
  };

  const removeLabInvestigation = (index: number) => {
    if (!treatmentPlan) return;
    const newLabs = treatmentPlan.labInvestigations.filter((_, i) => i !== index);
    setTreatmentPlan({ ...treatmentPlan, labInvestigations: newLabs });
  };

  const updateLabInvestigation = (index: number, field: keyof LabInvestigation, value: any) => {
    if (!treatmentPlan) return;
    const newLabs = [...treatmentPlan.labInvestigations];
    (newLabs[index] as any)[field] = value;
    setTreatmentPlan({ ...treatmentPlan, labInvestigations: newLabs });
  };



  // Fetch patient data and report information
  useEffect(() => {
    const fetchPatientData = async () => {
      if (!open || !patientId) return;
      
      setIsLoadingPatientData(true);
      try {
        // Fetch patient profile
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', patientId)
          .single();

        if (profileError) {
          console.error('Error fetching patient profile:', profileError);
          setPatientName('Unknown Patient');
        } else {
          setPatientName(profile?.full_name || 'Unknown Patient');
        }

        // Fetch report/analysis data if analysisId is provided
        if (analysisId && analysisId !== 'manual') {
          // Try to fetch from analysis_results table which should contain all analysis data
          try {
            const { data, error } = await supabase
              .from('analysis_results')
              .select('created_at, analysis_type')
              .eq('id', analysisId)
              .single();

            if (!error && data) {
              setReportDate(format(new Date(data.created_at), 'PPp'));
              setReportType(data.analysis_type || 'analysis');
            } else {
              console.log('Analysis not found in analysis_results, trying scans table');
              // Fallback to scans table
              const { data: scanData, error: scanError } = await supabase
                .from('scans')
                .select('created_at, product_name')
                .eq('id', analysisId)
                .single();

              if (!scanError && scanData) {
                setReportDate(format(new Date(scanData.created_at), 'PPp'));
                setReportType(scanData.product_name || 'scan');
              }
            }
          } catch (e) {
            console.error('Error fetching analysis data:', e);
            setReportDate('');
            setReportType('');
          }
        } else if (sessionId && sessionId !== 'manual') {
          // Try to get session information
          const { data: sessionData, error: sessionError } = await supabase
            .from('patient_scan_sessions')
            .select('created_at, session_type')
            .eq('id', sessionId)
            .single();

          if (!sessionError && sessionData) {
            setReportDate(format(new Date(sessionData.created_at), 'PPp'));
            setReportType(sessionData.session_type || '');
          }
        }
      } catch (error) {
        console.error('Error fetching patient data:', error);
        setPatientName('Unknown Patient');
      } finally {
        setIsLoadingPatientData(false);
      }
    };

    fetchPatientData();
  }, [open, patientId, analysisId, sessionId]);

  React.useEffect(() => {
    if (open && !treatmentPlan) {
      if ((mode === 'generate' || mode === 'refine') && sessionId !== 'manual') {
        generateTreatmentPlan();
      } else if (mode === 'view' && existingTreatmentPlan) {
        // Transform existing treatment plan data to component format
        console.log('Loading existing treatment plan:', existingTreatmentPlan);
        console.log('Suggested treatments:', existingTreatmentPlan.suggested_treatments);
        
        const treatmentDetails = existingTreatmentPlan.doctor_approved_treatments || existingTreatmentPlan.suggested_treatments;
        
        let transformedPlan: TreatmentPlan;
        
        // Check if data is in aiRecommendations format (new format)
        if (treatmentDetails?.aiRecommendations?.treatmentPlan) {
          // Format: comprehensive plans with aiRecommendations
          const aiPlan = treatmentDetails.aiRecommendations.treatmentPlan;
          const goals = treatmentDetails.aiRecommendations.treatmentGoals;
          const originalData = treatmentDetails.originalRefinedData;
          
          // Use fallback data from originalRefinedData if aiPlan arrays are empty
          const medications = (Array.isArray(aiPlan.medications) && aiPlan.medications.length > 0) ? 
            aiPlan.medications : 
            (Array.isArray(originalData?.medications) ? originalData.medications.map((med: any) => ({
              name: `${med.generic_name || ''} ${med.brand_examples ? `(${med.brand_examples.join(', ')})` : ''}`.trim(),
              dosage: `${med.strength || ''} ${med.dose || ''}`.trim(),
              frequency: med.frequency || '',
              duration: med.duration || ''
            })) : []);
            
          const procedures = (Array.isArray(aiPlan.procedures) && aiPlan.procedures.length > 0) ? 
            aiPlan.procedures : 
            (Array.isArray(originalData?.procedures) ? originalData.procedures.map((proc: any) => ({
              name: proc.procedure_name || proc.name || '',
              frequency: proc.frequency || '',
              description: proc.indication || proc.technique_parameters || proc.description || ''
            })) : []);
            
          const treatmentGoals = [
            ...(goals?.shortTerm || []),
            ...(goals?.longTerm || [])
          ].filter(Boolean);
          
          const fallbackGoals = Array.isArray(originalData?.treatment_goals) ? originalData.treatment_goals : [];
          
          // Extract lifestyle recommendations from multiple sources
          const lifestyleRecommendations = [];
          
          // From immediateActions or lifestyleChanges
          if (Array.isArray(aiPlan.immediateActions) && aiPlan.immediateActions.length > 0) {
            lifestyleRecommendations.push(...aiPlan.immediateActions);
          } else if (Array.isArray(aiPlan.lifestyleChanges) && aiPlan.lifestyleChanges.length > 0) {
            lifestyleRecommendations.push(...aiPlan.lifestyleChanges);
          }
          
          // From originalData adjunctive_care
          if (Array.isArray(originalData?.adjunctive_care)) {
            originalData.adjunctive_care.forEach((care: any) => {
              if (care.specific_recommendations && Array.isArray(care.specific_recommendations)) {
                lifestyleRecommendations.push(...care.specific_recommendations);
              }
            });
          }
          
          // From originalData counseling_points
          if (Array.isArray(originalData?.counseling_points)) {
            originalData.counseling_points.forEach((point: any) => {
              if (point.behavioral_changes && Array.isArray(point.behavioral_changes)) {
                lifestyleRecommendations.push(...point.behavioral_changes);
              }
            });
          }
          
          // Extract follow-up schedule
          const followUpData = originalData?.follow_up_plan || {};
          const followUpSchedule = aiPlan.followUpSchedule || {
            initialFollowUp: followUpData.initial_follow_up || '',
            regularFollowUps: followUpData.routine_follow_ups || '',
            totalDuration: followUpData.monitoring_schedule || ''
          };
          
          transformedPlan = {
            treatmentGoals: treatmentGoals.length > 0 ? treatmentGoals : (fallbackGoals.length > 0 ? fallbackGoals : ['']),
            medications,
            procedures,
            labInvestigations: Array.isArray(treatmentDetails?.labInvestigations) ? treatmentDetails.labInvestigations :
              (Array.isArray(originalData?.investigations) ? originalData.investigations.map((inv: any) => ({
                testName: inv.test_name || inv.testName || '', category: inv.category || '', priority: inv.priority || 'routine',
                clinicalReason: inv.clinical_reason || inv.clinicalReason || '', includeInOrder: true,
              })) : []),
            lifestyleChanges: lifestyleRecommendations.length > 0 ? lifestyleRecommendations : [''],
            durationWeeks: parseDurationToWeeks(treatmentDetails.aiRecommendations.estimatedDuration) || 0,
            followUpSchedule,
            specialInstructions: treatmentDetails.aiRecommendations.rationale || ''
          };
        } else if (treatmentDetails?.medications || treatmentDetails?.procedures || treatmentDetails?.treatment_goals) {
          // Format: comprehensive medical format (legacy format with direct fields)
          transformedPlan = {
            treatmentGoals: Array.isArray(treatmentDetails?.goals)
              ? (treatmentDetails.goals.length > 0 ? treatmentDetails.goals : [''])
              : (Array.isArray(treatmentDetails?.treatment_goals)
                  ? (treatmentDetails.treatment_goals.length > 0 ? treatmentDetails.treatment_goals : [''])
                  : ['']),
            medications: Array.isArray(treatmentDetails?.medications) ? 
              treatmentDetails.medications.map((med: any) => ({
                name: med.medication_name || med.name || `${med.generic_name || ''} (${med.brand_examples?.join(', ') || ''})`.trim(),
                dosage: med.dosage || `${med.strength || ''} ${med.dose || ''}`.trim(),
                frequency: med.frequency || '',
                duration: med.duration || ''
              })) : [],
            procedures: Array.isArray(treatmentDetails?.procedures) ? 
              treatmentDetails.procedures.map((proc: any) => ({
                name: proc.procedure_name || proc.name || '',
                frequency: proc.frequency || '',
                description: proc.indication || proc.technique_parameters || proc.description || ''
              })) : [],
            labInvestigations: Array.isArray(treatmentDetails?.labInvestigations) ? treatmentDetails.labInvestigations :
              (Array.isArray(treatmentDetails?.investigations) ? treatmentDetails.investigations.map((inv: any) => ({
                testName: inv.test_name || inv.testName || '', category: inv.category || '', priority: inv.priority || 'routine',
                clinicalReason: inv.clinical_reason || inv.clinicalReason || '', includeInOrder: true,
              })) : []),
            lifestyleChanges: (() => {
              const lifestyle = [
                ...(Array.isArray(treatmentDetails?.immediate_actions) ? treatmentDetails.immediate_actions : []),
                ...(Array.isArray(treatmentDetails?.adjunctive_care) ? treatmentDetails.adjunctive_care.flatMap((care: any) => 
                  Array.isArray(care.specific_recommendations) ? care.specific_recommendations : []
                ) : []),
                ...(Array.isArray(treatmentDetails?.counseling_points) ? treatmentDetails.counseling_points.flatMap((point: any) => 
                  Array.isArray(point.behavioral_changes) ? point.behavioral_changes : []
                ) : [])
              ].filter(Boolean);

              if (lifestyle.length > 0) return lifestyle;
              if (Array.isArray(treatmentDetails?.lifestyleChanges) && treatmentDetails.lifestyleChanges.length > 0) {
                return treatmentDetails.lifestyleChanges;
              }
              return [''];
            })(),
            durationWeeks: parseDurationToWeeks(treatmentDetails?.overall_duration) || existingTreatmentPlan.duration_weeks || 12,
            followUpSchedule: treatmentDetails?.follow_up_plan || existingTreatmentPlan.plan_details || {
              initialFollowUp: '2 weeks',
              regularFollowUps: '4 weeks',
              totalDuration: '3 months'
            },
            specialInstructions: [
              treatmentDetails?.safety_considerations?.emergency_instructions?.join('; '),
              treatmentDetails?.notes_for_doctor?.clinical_pearls?.join('; '),
              typeof treatmentDetails?.safety_considerations === 'string' ? treatmentDetails.safety_considerations : '',
              typeof treatmentDetails?.notes_for_doctor === 'string' ? treatmentDetails.notes_for_doctor : ''
            ].filter(Boolean).join('\n\n') || treatmentDetails?.specialInstructions || ''
          };
        } else {
          // Format: simple session-based plans with direct structure (goals, medications, etc.)
          console.log('Using simple format for treatment details:', treatmentDetails);
          
          transformedPlan = {
            treatmentGoals: Array.isArray(treatmentDetails?.goals) ? 
                           (treatmentDetails.goals.length > 0 ? treatmentDetails.goals : ['']) : 
                           (Array.isArray(treatmentDetails?.treatmentGoals) ? treatmentDetails.treatmentGoals : ['']),
            medications: Array.isArray(treatmentDetails?.medications) ? treatmentDetails.medications : [],
            procedures: Array.isArray(treatmentDetails?.procedures) ? treatmentDetails.procedures : [],
            labInvestigations: Array.isArray(treatmentDetails?.labInvestigations) ? treatmentDetails.labInvestigations : [],
            lifestyleChanges: Array.isArray(treatmentDetails?.lifestyleChanges) ? 
                             (treatmentDetails.lifestyleChanges.length > 0 ? treatmentDetails.lifestyleChanges : ['']) : [''],
            durationWeeks: existingTreatmentPlan.duration_weeks || 12,
            followUpSchedule: existingTreatmentPlan.plan_details || {
              initialFollowUp: '2 weeks',
              regularFollowUps: '4 weeks',
              totalDuration: '3 months'
            },
            specialInstructions: treatmentDetails?.specialInstructions || ''
          };
          
          console.log('Simple format transformed plan:', transformedPlan);
        }
        
        console.log('Transformed plan:', transformedPlan);
        setTreatmentPlan(transformedPlan);
      } else if (sessionId === 'manual') {
        // Create empty manual plan
        setTreatmentPlan({
          treatmentGoals: [''],
          medications: [],
          procedures: [],
          labInvestigations: [],
          lifestyleChanges: [''],
          durationWeeks: 12,
          followUpSchedule: {
            initialFollowUp: '2 weeks',
            regularFollowUps: '4 weeks',
            totalDuration: '3 months'
          },
          specialInstructions: ''
        });
      }
    }
  }, [open, mode, existingTreatmentPlan, sessionId]);

  // Reset treatment plan when modal closes
  React.useEffect(() => {
    if (!open) {
      setTreatmentPlan(null);
      setSavedTreatmentPlanId(null);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            {sessionId === 'manual' ? 'Create Manual Treatment Plan' : 
             mode === 'generate' ? 'Treatment Plan Generator' : 
             mode === 'refine' ? 'Refine Treatment Plan' : 'Treatment Plan Details'}
          </DialogTitle>
          {!isLoadingPatientData && (
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
              <div className="flex items-center gap-1">
                <User className="w-4 h-4" />
                <span className="font-medium">Patient:</span>
                <span>{patientName}</span>
              </div>
              {reportDate && (
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  <span className="font-medium">Analysis Date:</span>
                  <span>{reportDate}</span>
                </div>
              )}
              {reportType && (
                <div className="flex items-center gap-1">
                  <span className="font-medium">Type:</span>
                  <Badge variant="secondary" className="text-xs">
                    {reportType.charAt(0).toUpperCase() + reportType.slice(1)} Analysis
                  </Badge>
                </div>
              )}
            </div>
          )}
        </DialogHeader>

        {isGenerating ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">
                {mode === 'refine' ? 'Refining treatment plan based on comparison analysis...' : 'Generating personalized treatment plan...'}
              </p>
              {mode === 'refine' && comparisonData && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg text-left max-w-md mx-auto">
                  <h4 className="font-semibold text-sm mb-2">Refinement Context:</h4>
                  <p className="text-xs text-gray-600">
                    Improvement Score: {comparisonData.improvement_score || 0}%
                  </p>
                  {comparisonData.comparison_summary && (
                    <p className="text-xs text-gray-600 mt-1">
                      {comparisonData.comparison_summary.substring(0, 100)}...
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : treatmentPlan ? (
          <Tabs defaultValue="goals" className="w-full">
            <TabsList className={`grid w-full ${mode === 'refine' ? 'grid-cols-7' : 'h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'}`}>
              <TabsTrigger value="goals">Goals</TabsTrigger>
              <TabsTrigger value="medications">Medications</TabsTrigger>
              <TabsTrigger value="procedures">Procedures</TabsTrigger>
              <TabsTrigger value="labs" className="flex items-center gap-1">
                <FlaskConical className="w-3 h-3" />
                Labs
                {treatmentPlan.labInvestigations.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{treatmentPlan.labInvestigations.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="lifestyle">Lifestyle</TabsTrigger>
              <TabsTrigger value="schedule">Schedule</TabsTrigger>
              {mode === 'refine' && <TabsTrigger value="rationale">Rationale</TabsTrigger>}
            </TabsList>

            <TabsContent value="goals" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    Treatment Goals
                  </CardTitle>
                </CardHeader>
                 <CardContent className="space-y-3">
                   {treatmentPlan && treatmentPlan.treatmentGoals && treatmentPlan.treatmentGoals.map((goal, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        value={goal}
                        onChange={(e) => updateTreatmentGoals(index, e.target.value)}
                        placeholder="Enter treatment goal"
                        readOnly={mode === 'view' && !isEditing && sessionId !== 'manual'}
                      />
                      {(mode === 'generate' || mode === 'refine' || sessionId === 'manual' || isEditing) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removeTreatmentGoal(index)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {(mode === 'generate' || mode === 'refine' || sessionId === 'manual' || isEditing) && (
                    <Button
                      variant="outline"
                      onClick={addTreatmentGoal}
                      className="w-full"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Goal
                    </Button>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="medications" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Pill className="w-4 h-4" />
                    Medications
                  </CardTitle>
                </CardHeader>
                <CardContent>
                   {treatmentPlan && treatmentPlan.medications && treatmentPlan.medications.length > 0 ? (
                     <div className="space-y-4">
                       {treatmentPlan.medications.map((med, index) => (
                        <div key={index} className="border rounded-lg p-4 space-y-3 relative">
                          {(mode === 'generate' || isEditing) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => removeMedication(index)}
                              className="absolute top-2 right-2"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          )}
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label>Medication Name</Label>
                              <Input
                                value={med.name}
                                onChange={(e) => {
                                  const newMeds = [...treatmentPlan.medications];
                                  newMeds[index].name = e.target.value;
                                  setTreatmentPlan({ ...treatmentPlan, medications: newMeds });
                                }}
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                            <div>
                              <Label>Dosage</Label>
                              <Input
                                value={med.dosage}
                                onChange={(e) => {
                                  const newMeds = [...treatmentPlan.medications];
                                  newMeds[index].dosage = e.target.value;
                                  setTreatmentPlan({ ...treatmentPlan, medications: newMeds });
                                }}
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label>Frequency</Label>
                              <Input
                                value={med.frequency}
                                onChange={(e) => {
                                  const newMeds = [...treatmentPlan.medications];
                                  newMeds[index].frequency = e.target.value;
                                  setTreatmentPlan({ ...treatmentPlan, medications: newMeds });
                                }}
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                            <div>
                              <Label>Duration</Label>
                              <Input
                                value={med.duration}
                                onChange={(e) => {
                                  const newMeds = [...treatmentPlan.medications];
                                  newMeds[index].duration = e.target.value;
                                  setTreatmentPlan({ ...treatmentPlan, medications: newMeds });
                                }}
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">No medications recommended</p>
                  )}
                  {(mode === 'generate' || isEditing) && (
                    <Button
                      variant="outline"
                      onClick={addMedication}
                      className="w-full mt-4"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Medication
                    </Button>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="procedures" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4" />
                    Recommended Procedures
                  </CardTitle>
                </CardHeader>
                <CardContent>
                   {treatmentPlan && treatmentPlan.procedures && treatmentPlan.procedures.length > 0 ? (
                     <div className="space-y-4">
                       {treatmentPlan.procedures.map((proc, index) => (
                        <div key={index} className="border rounded-lg p-4 space-y-3 relative">
                          {(mode === 'generate' || isEditing) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => removeProcedure(index)}
                              className="absolute top-2 right-2"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          )}
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label>Procedure Name</Label>
                              <Input
                                value={proc.name}
                                onChange={(e) => {
                                  const newProcs = [...treatmentPlan.procedures];
                                  newProcs[index].name = e.target.value;
                                  setTreatmentPlan({ ...treatmentPlan, procedures: newProcs });
                                }}
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                            <div>
                              <Label>Frequency</Label>
                              <Input
                                value={proc.frequency}
                                onChange={(e) => {
                                  const newProcs = [...treatmentPlan.procedures];
                                  newProcs[index].frequency = e.target.value;
                                  setTreatmentPlan({ ...treatmentPlan, procedures: newProcs });
                                }}
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                          </div>
                          <div>
                            <Label>Description</Label>
                            <Textarea
                              value={proc.description}
                              onChange={(e) => {
                                const newProcs = [...treatmentPlan.procedures];
                                newProcs[index].description = e.target.value;
                                setTreatmentPlan({ ...treatmentPlan, procedures: newProcs });
                              }}
                              readOnly={mode === 'view' && !isEditing}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">No procedures recommended</p>
                  )}
                  {(mode === 'generate' || isEditing) && (
                    <Button
                      variant="outline"
                      onClick={addProcedure}
                      className="w-full mt-4"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Procedure
                    </Button>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="labs" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4" />
                    Lab Investigations
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {treatmentPlan && treatmentPlan.labInvestigations && treatmentPlan.labInvestigations.length > 0 ? (
                    <div className="space-y-4">
                      {treatmentPlan.labInvestigations.map((lab, index) => (
                        <div key={index} className="border rounded-lg p-4 space-y-3 relative">
                          {(mode === 'generate' || mode === 'refine' || isEditing || sessionId === 'manual') && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => removeLabInvestigation(index)}
                              className="absolute top-2 right-2"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          )}
                          <div className="flex items-center gap-2 mb-2">
                            <Checkbox
                              checked={lab.includeInOrder}
                              onCheckedChange={(checked) => updateLabInvestigation(index, 'includeInOrder', !!checked)}
                              disabled={mode === 'view' && !isEditing}
                            />
                            <Label className="text-xs text-muted-foreground">Include in lab orders</Label>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label>Test Name</Label>
                              <Input
                                value={lab.testName}
                                onChange={(e) => updateLabInvestigation(index, 'testName', e.target.value)}
                                placeholder="e.g. Complete Blood Count"
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                            <div>
                              <Label>Category</Label>
                              <Input
                                value={lab.category}
                                onChange={(e) => updateLabInvestigation(index, 'category', e.target.value)}
                                placeholder="e.g. hematology"
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label>Priority</Label>
                              <Input
                                value={lab.priority}
                                onChange={(e) => updateLabInvestigation(index, 'priority', e.target.value)}
                                placeholder="routine / urgent / stat"
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                            <div>
                              <Label>Clinical Reason</Label>
                              <Input
                                value={lab.clinicalReason}
                                onChange={(e) => updateLabInvestigation(index, 'clinicalReason', e.target.value)}
                                placeholder="Why this test is needed"
                                readOnly={mode === 'view' && !isEditing}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">No lab investigations suggested</p>
                  )}
                  {(mode === 'generate' || mode === 'refine' || isEditing || sessionId === 'manual') && (
                    <Button
                      variant="outline"
                      onClick={addLabInvestigation}
                      className="w-full mt-4"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Lab Investigation
                    </Button>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="lifestyle" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4" />
                    Lifestyle Changes
                  </CardTitle>
                </CardHeader>
                 <CardContent className="space-y-3">
                   {treatmentPlan && treatmentPlan.lifestyleChanges && treatmentPlan.lifestyleChanges.map((change, index) => (
                    <div key={index} className="flex gap-2">
                      <Textarea
                        value={change}
                        onChange={(e) => updateLifestyleChange(index, e.target.value)}
                        placeholder="Enter lifestyle recommendation"
                        rows={3}
                        className="flex-1 min-w-0 w-full"
                        readOnly={mode === 'view' && !isEditing && sessionId !== 'manual'}
                      />
                      {(mode === 'generate' || mode === 'refine' || sessionId === 'manual' || isEditing) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          onClick={() => removeLifestyleChange(index)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {(mode === 'generate' || mode === 'refine' || sessionId === 'manual' || isEditing) && (
                    <Button
                      variant="outline"
                      onClick={addLifestyleChange}
                      className="w-full"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Lifestyle Change
                    </Button>
                  )}
                </CardContent>
              </Card>

              {treatmentPlan && treatmentPlan.specialInstructions && (
                <Card>
                  <CardHeader>
                    <CardTitle>Special Instructions</CardTitle>
                  </CardHeader>
                  <CardContent>
                     <Textarea
                       value={treatmentPlan?.specialInstructions || ''}
                       onChange={(e) => {
                         if (treatmentPlan) {
                           setTreatmentPlan({
                             ...treatmentPlan,
                             specialInstructions: e.target.value
                           });
                         }
                       }}
                       rows={4}
                        readOnly={mode === 'view' && !isEditing && sessionId !== 'manual'}
                     />
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="schedule" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Follow-up Schedule
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Treatment Duration (weeks)</Label>
                     <Input
                       type="number"
                       value={treatmentPlan?.durationWeeks || 0}
                       onChange={(e) => {
                         if (treatmentPlan) {
                           setTreatmentPlan({
                             ...treatmentPlan,
                             durationWeeks: parseInt(e.target.value) || 0
                           });
                         }
                       }}
                      readOnly={mode === 'view' && sessionId !== 'manual'}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label>Initial Follow-up</Label>
                       <Input
                         value={treatmentPlan?.followUpSchedule?.initialFollowUp || ''}
                         onChange={(e) => {
                           if (treatmentPlan) {
                             setTreatmentPlan({
                               ...treatmentPlan,
                               followUpSchedule: {
                                 ...treatmentPlan.followUpSchedule,
                                 initialFollowUp: e.target.value
                               }
                             });
                           }
                         }}
                         readOnly={mode === 'view' && sessionId !== 'manual'}
                       />
                    </div>
                    <div>
                      <Label>Regular Follow-ups</Label>
                       <Input
                         value={treatmentPlan?.followUpSchedule?.regularFollowUps || ''}
                         onChange={(e) => {
                           if (treatmentPlan) {
                             setTreatmentPlan({
                               ...treatmentPlan,
                               followUpSchedule: {
                                 ...treatmentPlan.followUpSchedule,
                                 regularFollowUps: e.target.value
                               }
                             });
                           }
                         }}
                         readOnly={mode === 'view' && sessionId !== 'manual'}
                       />
                    </div>
                    <div>
                      <Label>Total Duration</Label>
                       <Input
                         value={treatmentPlan?.followUpSchedule?.totalDuration || ''}
                         onChange={(e) => {
                           if (treatmentPlan) {
                             setTreatmentPlan({
                               ...treatmentPlan,
                               followUpSchedule: {
                                 ...treatmentPlan.followUpSchedule,
                                 totalDuration: e.target.value
                               }
                             });
                           }
                         }}
                         readOnly={mode === 'view' && sessionId !== 'manual'}
                       />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {mode === 'refine' && (
              <TabsContent value="rationale" className="space-y-4">
                {treatmentPlan.comparisonContext && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Target className="w-4 h-4" />
                        Comparison Context
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                        <span className="font-medium">Improvement Score:</span>
                        <Badge variant={treatmentPlan.comparisonContext.improvementScore! >= 70 ? 'default' : 
                               treatmentPlan.comparisonContext.improvementScore! >= 50 ? 'secondary' : 'destructive'}>
                          {treatmentPlan.comparisonContext.improvementScore}%
                        </Badge>
                      </div>
                      {treatmentPlan.comparisonContext.keyFindings && (
                        <div>
                          <Label className="font-medium">Key Findings:</Label>
                          <p className="text-sm text-gray-600 mt-1">{treatmentPlan.comparisonContext.keyFindings}</p>
                        </div>
                      )}
                      {treatmentPlan.comparisonContext.recommendations && (
                        <div>
                          <Label className="font-medium">AI Recommendations:</Label>
                          <p className="text-sm text-gray-600 mt-1">{treatmentPlan.comparisonContext.recommendations}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {treatmentPlan.refinementRationale && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Lightbulb className="w-4 h-4" />
                        Refinement Rationale
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {treatmentPlan.refinementRationale.improvementAnalysis && (
                        <div>
                          <Label className="font-medium text-blue-700">Improvement Analysis:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-blue-50 rounded-lg">
                            {treatmentPlan.refinementRationale.improvementAnalysis}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.refinementRationale.keyChangesObserved && (
                        <div>
                          <Label className="font-medium text-green-700">Key Changes Observed:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-green-50 rounded-lg">
                            {treatmentPlan.refinementRationale.keyChangesObserved}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.refinementRationale.treatmentEffectiveness && (
                        <div>
                          <Label className="font-medium text-purple-700">Treatment Effectiveness:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-purple-50 rounded-lg">
                            {treatmentPlan.refinementRationale.treatmentEffectiveness}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.refinementRationale.reasonsForChange && (
                        <div>
                          <Label className="font-medium text-orange-700">Reasons for Changes:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-orange-50 rounded-lg">
                            {treatmentPlan.refinementRationale.reasonsForChange}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.refinementRationale.expectedBenefits && (
                        <div>
                          <Label className="font-medium text-emerald-700">Expected Benefits:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-emerald-50 rounded-lg">
                            {treatmentPlan.refinementRationale.expectedBenefits}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {treatmentPlan.changeSummary && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Stethoscope className="w-4 h-4" />
                        Change Summary
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {treatmentPlan.changeSummary.medicationsChanged && (
                        <div>
                          <Label className="font-medium text-red-700">Medications Modified:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-red-50 rounded-lg">
                            {treatmentPlan.changeSummary.medicationsChanged}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.changeSummary.proceduresModified && (
                        <div>
                          <Label className="font-medium text-indigo-700">Procedures Modified:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-indigo-50 rounded-lg">
                            {treatmentPlan.changeSummary.proceduresModified}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.changeSummary.lifestyleAdjustments && (
                        <div>
                          <Label className="font-medium text-teal-700">Lifestyle Adjustments:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-teal-50 rounded-lg">
                            {treatmentPlan.changeSummary.lifestyleAdjustments}
                          </p>
                        </div>
                      )}
                      {treatmentPlan.changeSummary.followUpAdjustments && (
                        <div>
                          <Label className="font-medium text-pink-700">Follow-up Adjustments:</Label>
                          <p className="text-sm text-gray-700 mt-1 p-3 bg-pink-50 rounded-lg">
                            {treatmentPlan.changeSummary.followUpAdjustments}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            )}
          </Tabs>
        ) : (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Failed to generate treatment plan. Please try again.</p>
            <Button onClick={generateTreatmentPlan} className="mt-4">
              Retry Generation
            </Button>
          </div>
        )}

        <DialogFooter>
          <div className="flex justify-between items-center w-full">
            <div className="flex items-center gap-2">
              {/* Prescription Generator - show when treatment plan is saved or in view mode */}
              {((savedTreatmentPlanId || (mode === 'view' && existingTreatmentPlan)) && doctorId) && (
                <PrescriptionGenerator
                  treatmentPlanId={savedTreatmentPlanId || existingTreatmentPlan?.id}
                  doctorId={doctorId}
                  patientId={patientId}
                  sessionId={sessionId}
                  patientName={patientName}
                />
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {mode === 'view' ? 'Close' : 'Cancel'}
              </Button>
              
              {/* Edit button for view mode - show for all saved plans when not editing */}
              {mode === 'view' && !isEditing && (
                <Button 
                  onClick={() => setIsEditing(true)}
                  variant="outline"
                >
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit Plan
                </Button>
              )}
              
              {/* Approve button for pending treatments in view mode */}
              {mode === 'view' && existingTreatmentPlan?.approval_status === 'pending' && !isEditing && (
                <Button 
                  onClick={async () => {
                    setIsApproving(true);
                    try {
                      const { error } = await supabase.functions.invoke('approve-treatment-suggestion', {
                        body: {
                          treatment_id: existingTreatmentPlan.id,
                          patient_id: patientId,
                          doctor_notes: approvalNotes
                        }
                      });

                      if (error) throw error;

                      toast({
                        title: "✅ Treatment Approved",
                        description: "The treatment plan has been approved successfully",
                      });

                      onOpenChange(false);
                      onTreatmentSaved?.();
                    } catch (error) {
                      console.error('Error approving treatment:', error);
                      toast({
                        title: "❌ Approval Failed",
                        description: "Failed to approve the treatment plan",
                        variant: "destructive"
                      });
                    } finally {
                      setIsApproving(false);
                    }
                  }}
                  disabled={isApproving}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isApproving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Approve Treatment
                    </>
                  )}
                </Button>
              )}
              
              {/* Save button for edit mode or initial generation */}
              {treatmentPlan && (mode === 'generate' || mode === 'refine' || sessionId === 'manual' || isEditing) && (
                <Button onClick={saveTreatmentPlan} disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              )}
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};