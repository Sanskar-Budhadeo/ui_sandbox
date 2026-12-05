import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Brain, RefreshCw, CheckCircle, AlertTriangle, Stethoscope, Pill, ClipboardList, Loader2, FileText } from 'lucide-react';
import { useTreatmentRefinement } from '@/hooks/useTreatmentRefinement';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';

// Normalize AI fields that should be string[] but may arrive as strings/objects.
const toArray = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.filter((x) => x != null && x !== '').map((x) => String(x));
  if (typeof v === 'string' && v.trim()) {
    return v.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
};

interface EnhancedTreatmentPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  treatmentPlan: any;
  planId: string;
  patientId: string;
  doctorId: string;
  sessionId?: string;
  analysisType: 'facial' | 'hair' | 'skin';
  onPlanRefined?: (refinedPlan: any) => void;
}

export const EnhancedTreatmentPlanModal: React.FC<EnhancedTreatmentPlanModalProps> = ({
  isOpen,
  onClose,
  treatmentPlan,
  planId,
  patientId,
  doctorId,
  sessionId,
  analysisType,
  onPlanRefined
}) => {
  const [refinementNotes, setRefinementNotes] = useState('');
  const [selectedFocusAreas, setSelectedFocusAreas] = useState<string[]>([]);
  const [showRefinement, setShowRefinement] = useState(false);
  const [prescribedMedications, setPrescribedMedications] = useState<any[]>([]);
  const [pendingMedications, setPendingMedications] = useState<any[]>([]);
  const [approvingMedication, setApprovingMedication] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showQuickRx, setShowQuickRx] = useState(false);
  const { refineTreatmentPlan, isRefining } = useTreatmentRefinement();
  const { toast } = useToast();

  // Normalize the saved-plan shape — DB rows store the actual content under
  // `suggested_treatments`, and the AI produces a mix of snake_case and
  // camelCase keys (goals/treatment_goals, warnings/safety_considerations,
  // followUp/follow_up_plan, etc.). Resolve once so the renderers below stay
  // simple.
  const plan = useMemo(() => {
    const raw: any = treatmentPlan?.suggested_treatments ?? treatmentPlan ?? {};
    const safety = raw?.safety_considerations ?? {
      immediate_risks: toArray(raw?.warnings),
      long_term_monitoring: toArray(raw?.lifestyleChanges ?? raw?.lifestyle_changes),
      emergency_instructions: toArray(raw?.specialInstructions ?? raw?.special_instructions ?? raw?.instructions),
    };
    const followUp = raw?.follow_up_plan ?? (raw?.followUp
      ? { initial_follow_up: typeof raw.followUp === 'string' ? raw.followUp : (raw.followUp?.initial_follow_up || ''), routine_follow_ups: typeof raw.followUp === 'object' ? raw.followUp?.routine_follow_ups : undefined }
      : undefined);
    // Real diagnoses are short noun phrases ("Healing wound/Scar", "Acne vulgaris"),
    // never sentence-like recommendations ("Obtain histopathological …", "Refer to …").
    const looksLikeDiagnosis = (v: unknown): v is string => {
      if (typeof v !== 'string') return false;
      const t = v.trim();
      if (!t || t.length > 90) return false;
      if (/[.!?]$/.test(t)) return false;
      if (/^(obtain|perform|refer|consider|recommend|schedule|advise|ensure|educate|reduce|minimi[sz]e|monitor|start|initiate|continue|discontinue|avoid|apply|prescribe|follow[- ]up)\b/i.test(t)) return false;
      if (t.split(/\s+/).length > 8) return false;
      return true;
    };
    const diagnosisCandidates: unknown[] = [
      raw?.diagnosis?.name,
      raw?.diagnosis?.condition,
      raw?.diagnosis?.diagnosis,
      typeof raw?.diagnosis === 'string' ? raw.diagnosis : undefined,
      raw?.primary_diagnosis,
      raw?.diagnosis_name,
      raw?.classification?.primary_prediction,
      raw?.primary_prediction,
      raw?.condition_type,
    ];
    const diagnosisText = diagnosisCandidates.find(looksLikeDiagnosis) as string | undefined;
    return {
      goals: toArray(raw?.treatment_goals ?? raw?.goals),
      procedures: Array.isArray(raw?.procedures) ? raw.procedures : [],
      medications: Array.isArray(raw?.medications) ? raw.medications : [],
      safety_considerations: safety,
      follow_up_plan: followUp,
      diagnosisText,
    };
  }, [treatmentPlan]);


  const focusAreaOptions = [
    'Medication dosage optimization',
    'Procedure frequency adjustment',
    'Follow-up schedule modification',
    'Safety monitoring enhancement',
    'Patient compliance strategies',
    'Cost-effectiveness improvements',
    'Alternative treatment options',
    'Contraindication considerations'
  ];

  const handleFocusAreaChange = (area: string, checked: boolean) => {
    if (checked) {
      setSelectedFocusAreas(prev => [...prev, area]);
    } else {
      setSelectedFocusAreas(prev => prev.filter(a => a !== area));
    }
  };

  const handleRefinePlan = async () => {
    if (!refinementNotes.trim() || selectedFocusAreas.length === 0) {
      return;
    }

    const result = await refineTreatmentPlan({
      originalPlanId: planId,
      patientId,
      doctorId,
      refinementNotes,
      focusAreas: selectedFocusAreas,
      sessionId,
      analysisType
    });

    if (result?.success) {
      onPlanRefined?.(result.refinedPlan);
      setShowRefinement(false);
      setRefinementNotes('');
      setSelectedFocusAreas([]);
    }
  };

  useEffect(() => {
    // Extract medications from the treatmentPlan prop if it's a pending treatment
    if (treatmentPlan?.suggested_treatments?.medications) {
      const medications = treatmentPlan.suggested_treatments.medications.map((med: any) => ({
        ...med,
        treatmentId: treatmentPlan.id
      }));
      
      if (treatmentPlan.approval_status === 'pending') {
        setPendingMedications(medications);
      } else if (treatmentPlan.approval_status === 'approved') {
        setPrescribedMedications(medications);
      }
    }

    // Also fetch any existing approved medications
    const fetchApprovedMedications = async () => {
      if (!sessionId || !patientId) return;

      try {
        const { data: approvedData } = await supabase
          .from('treatment_suggestions')
          .select('suggested_treatments')
          .eq('session_id', sessionId)
          .eq('patient_id', patientId)
          .eq('approval_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(1);

        const approvedTreatments = approvedData?.[0]?.suggested_treatments as any;
        if (approvedTreatments?.medications) {
          setPrescribedMedications(approvedTreatments.medications);
        }
      } catch (error) {
        console.error('Error fetching approved medications:', error);
      }
    };

    fetchApprovedMedications();
  }, [treatmentPlan, sessionId, patientId]);

  const formatDosage = (dosage: any, unit = 'mL') => {
    if (typeof dosage === 'number') {
      return `${dosage} ${unit}`;
    }
    return dosage || 'As prescribed';
  };

  const handleApproveMedication = async (treatmentId: string) => {
    setApprovingMedication(treatmentId);
    
    try {
      const { error } = await supabase.functions.invoke('approve-treatment-suggestion', {
        body: {
          treatment_id: treatmentId,
          patient_id: patientId
        }
      });

      if (error) {
        console.error('Error approving medication:', error);
        return;
      }

      // Refresh medications after approval
      setPendingMedications(prev => prev.filter(med => med.treatmentId !== treatmentId));
      
      // Refetch approved medications
      const { data: approvedData } = await supabase
        .from('treatment_suggestions')
        .select('suggested_treatments')
        .eq('session_id', sessionId)
        .eq('patient_id', patientId)
        .eq('approval_status', 'approved')
        .order('created_at', { ascending: false })
        .limit(1);

      const approvedTreatments = approvedData?.[0]?.suggested_treatments as any;
      if (approvedTreatments?.medications) {
        setPrescribedMedications(approvedTreatments.medications);
      }
    } catch (error) {
      console.error('Error approving medication:', error);
    } finally {
      setApprovingMedication(null);
    }
  };

  const handleRejectMedication = async (treatmentId: string) => {
    try {
      const { error } = await supabase
        .from('treatment_suggestions')
        .update({ approval_status: 'rejected' })
        .eq('id', treatmentId);

      if (error) {
        console.error('Error rejecting medication:', error);
        return;
      }

      // Remove from pending medications
      setPendingMedications(prev => prev.filter(med => med.treatmentId !== treatmentId));
    } catch (error) {
      console.error('Error rejecting medication:', error);
    }
  };

  const renderMedications = () => (
    <div className="space-y-6">
      {/* Pending Medications Awaiting Approval */}
      {pendingMedications.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Pending Medications (Awaiting Approval)
          </h3>
          <div className="space-y-4">
            {pendingMedications.map((med: any, index: number) => (
              <Card key={index} className="border-l-4 border-l-amber-500">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Pill className="w-5 h-5 text-amber-500" />
                      {med.medication_name || med.name || 'Prescribed Medication'}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-sm bg-amber-100 text-amber-800">
                        Pending Approval
                      </Badge>
                      <Badge variant="outline" className="text-sm">
                        {med.type || 'Topical'}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium">Dosage & Frequency</Label>
                      <p className="text-sm text-muted-foreground">
                        {formatDosage(med.dosage)} - {med.frequency || 'As prescribed'}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">Duration</Label>
                      <p className="text-sm text-muted-foreground">{med.duration || 'Ongoing'}</p>
                    </div>
                  </div>
                  
                  {med.instructions && (
                    <div>
                      <Label className="text-sm font-medium">Instructions</Label>
                      <p className="text-sm text-muted-foreground">{med.instructions}</p>
                    </div>
                  )}
                  
                  {toArray(med.contraindications).length > 0 && (
                    <div>
                      <Label className="text-sm font-medium text-red-600">Contraindications</Label>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {toArray(med.contraindications).map((contra: string, i: number) => (
                          <Badge key={i} variant="destructive" className="text-xs">
                            {contra}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {toArray(med.side_effects).length > 0 && (
                    <div>
                      <Label className="text-sm font-medium text-amber-600">Side Effects</Label>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {toArray(med.side_effects).map((effect: string, i: number) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {effect}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div className="flex gap-2 pt-2 border-t">
                    <Button
                      size="sm"
                      onClick={() => handleApproveMedication(med.treatmentId)}
                      disabled={approvingMedication === med.treatmentId}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      {approvingMedication === med.treatmentId ? (
                        <RefreshCw className="w-4 h-4 animate-spin mr-1" />
                      ) : (
                        <CheckCircle className="w-4 h-4 mr-1" />
                      )}
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRejectMedication(med.treatmentId)}
                      className="border-red-200 text-red-600 hover:bg-red-50"
                    >
                      Reject
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Approved Prescribed Medications */}
      {prescribedMedications.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            Approved Medications
          </h3>
          <div className="space-y-4">
            {prescribedMedications.map((med: any, index: number) => (
              <Card key={index} className="border-l-4 border-l-green-500">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Pill className="w-5 h-5 text-green-600" />
                      {med.medication_name || med.name || 'Prescribed Medication'}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-sm bg-green-100 text-green-800">
                        Approved
                      </Badge>
                      <Badge variant="outline" className="text-sm">
                        {med.type || 'Topical'}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium">Dosage & Frequency</Label>
                      <p className="text-sm text-muted-foreground">
                        {formatDosage(med.dosage)} - {med.frequency || 'As prescribed'}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">Duration</Label>
                      <p className="text-sm text-muted-foreground">{med.duration || 'Ongoing'}</p>
                    </div>
                  </div>
                  
                  {med.instructions && (
                    <div>
                      <Label className="text-sm font-medium">Instructions</Label>
                      <p className="text-sm text-muted-foreground">{med.instructions}</p>
                    </div>
                  )}
                  
                  {toArray(med.contraindications).length > 0 && (
                    <div>
                      <Label className="text-sm font-medium text-red-600">Contraindications</Label>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {toArray(med.contraindications).map((contra: string, i: number) => (
                          <Badge key={i} variant="destructive" className="text-xs">
                            {contra}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {toArray(med.side_effects).length > 0 && (
                    <div>
                      <Label className="text-sm font-medium text-amber-600">Side Effects</Label>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {toArray(med.side_effects).map((effect: string, i: number) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {effect}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Original Treatment Plan Medications */}
      {plan.medications.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4">Treatment Plan Medications</h3>
          <div className="space-y-4">
            {plan.medications.map((med: any, index: number) => {
              const medName = med.medication_name || med.generic_name || med.name || 'Prescribed Medication';
              const typeLabel = med.type || [med.route, med.pharmaceutical_form].filter(Boolean).join(' ') || 'Topical';
              const dosageText = formatDosage(med.dosage || med.strength);
              const frequencyText = med.frequency || med.dose || 'As prescribed';
              const instructionsText = med.instructions || med.indication;
              return (
                <Card key={index} className="border-l-4 border-l-blue-500">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Pill className="w-5 h-5 text-blue-600" />
                        {medName}
                      </CardTitle>
                      <Badge variant="outline" className="text-sm">
                        {typeLabel}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium">Dosage & Frequency</Label>
                        <p className="text-sm text-muted-foreground">
                          {dosageText} - {frequencyText}
                        </p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium">Duration</Label>
                        <p className="text-sm text-muted-foreground">{med.duration || 'Ongoing'}</p>
                      </div>
                    </div>

                    {instructionsText && (
                      <div>
                        <Label className="text-sm font-medium">Instructions</Label>
                        <p className="text-sm text-muted-foreground">{instructionsText}</p>
                      </div>
                    )}

                    {toArray(med.contraindications).length > 0 && (
                      <div>
                        <Label className="text-sm font-medium text-red-600">Contraindications</Label>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {toArray(med.contraindications).map((contra: string, i: number) => (
                            <Badge key={i} variant="destructive" className="text-xs">
                              {contra}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {toArray(med.side_effects).length > 0 && (
                      <div>
                        <Label className="text-sm font-medium text-amber-600">Side Effects</Label>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {toArray(med.side_effects).map((effect: string, i: number) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {effect}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {toArray(med.monitoring_required).length > 0 && (
                      <div>
                        <Label className="text-sm font-medium text-amber-600">Monitoring Required</Label>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {toArray(med.monitoring_required).map((monitor: string, i: number) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {monitor}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {prescribedMedications.length === 0 && pendingMedications.length === 0 && !plan.medications.length && (
        <p className="text-muted-foreground">No medications prescribed.</p>
      )}
    </div>
  );

  const renderProcedures = () => (
    <div className="space-y-4">
      {plan.procedures.length > 0 ? plan.procedures.map((proc: any, index: number) => {
        const procName = proc.procedure_name || proc.name || proc.procedure || 'Procedure';
        const frequency = typeof proc.frequency === 'string' ? proc.frequency : (proc.frequency?.text || proc.schedule || '');
        const sessions = proc.total_sessions ?? proc.sessions ?? proc.number_of_sessions ?? '';
        const indication = typeof proc.indication === 'string' ? proc.indication : (proc.indication?.text || proc.reason || '');
        const technique = typeof proc.technique_parameters === 'string' ? proc.technique_parameters : (proc.technique || proc.parameters || '');
        const setting = typeof proc.clinical_setting === 'string' ? proc.clinical_setting : (proc.setting || '');
        return (
          <Card key={index} className="border-l-4 border-l-green-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-green-600" />
                {procName}
              </CardTitle>
              {setting && (
                <Badge variant="outline" className="w-fit">
                  {setting}
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Frequency</Label>
                  <p className="text-sm text-muted-foreground">{frequency || '—'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Total Sessions</Label>
                  <p className="text-sm text-muted-foreground">{sessions || '—'}</p>
                </div>
              </div>

              {indication && (
                <div>
                  <Label className="text-sm font-medium">Indication</Label>
                  <p className="text-sm text-muted-foreground">{indication}</p>
                </div>
              )}

              {technique && (
                <div>
                  <Label className="text-sm font-medium">Technique Parameters</Label>
                  <p className="text-sm text-muted-foreground">{technique}</p>
                </div>
              )}
            </CardContent>
          </Card>
        );
      }) : <p className="text-muted-foreground">No procedures recommended.</p>}
    </div>
  );

  const renderSafetyConsiderations = () => {
    const safety = plan.safety_considerations || {};
    const immediate = toArray(safety.immediate_risks);
    const longTerm = toArray(safety.long_term_monitoring);
    const emergency = toArray(safety.emergency_instructions);
    if (immediate.length === 0 && longTerm.length === 0 && emergency.length === 0) {
      return <p className="text-muted-foreground">No safety considerations recorded.</p>;
    }
    return (
      <div className="space-y-4">
        <Card className="border-l-4 border-l-red-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              Safety Considerations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {immediate.length > 0 && (
              <div>
                <Label className="text-sm font-medium text-red-600">Immediate Risks</Label>
                <ul className="list-disc list-inside text-sm text-muted-foreground mt-1">
                  {immediate.map((risk: string, i: number) => (<li key={i}>{risk}</li>))}
                </ul>
              </div>
            )}
            {longTerm.length > 0 && (
              <div>
                <Label className="text-sm font-medium text-amber-600">Long-term Monitoring</Label>
                <ul className="list-disc list-inside text-sm text-muted-foreground mt-1">
                  {longTerm.map((m: string, i: number) => (<li key={i}>{m}</li>))}
                </ul>
              </div>
            )}
            {emergency.length > 0 && (
              <div>
                <Label className="text-sm font-medium text-red-600">Emergency Instructions</Label>
                <ul className="list-disc list-inside text-sm text-muted-foreground mt-1">
                  {emergency.map((ins: string, i: number) => (<li key={i}>{ins}</li>))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent elevated className="max-w-4xl h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="w-6 h-6 text-blue-600" />
            Enhanced Treatment Plan
            {treatmentPlan?.refinement_metadata && (
              <Badge className="bg-green-100 text-green-800">Refined</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          <Tabs defaultValue="overview" className="h-full flex flex-col">
            <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="medications">Medications</TabsTrigger>
              <TabsTrigger value="procedures">Procedures</TabsTrigger>
              <TabsTrigger value="safety">Safety</TabsTrigger>
              <TabsTrigger value="refinement">Refine</TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto">
              <TabsContent value="overview" className="space-y-4 mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      Treatment Goals
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {plan.goals.length > 0 ? (
                      <ul className="space-y-2">
                        {plan.goals.map((goal: string, index: number) => (
                          <li key={index} className="flex items-start gap-2">
                            <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                            <span className="text-sm">{goal}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground">No treatment goals defined.</p>
                    )}
                  </CardContent>
                </Card>

                {plan.follow_up_plan && (plan.follow_up_plan.initial_follow_up || plan.follow_up_plan.routine_follow_ups) && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <ClipboardList className="w-5 h-5 text-purple-600" />
                        Follow-up Schedule
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium">Initial Follow-up</Label>
                        <p className="text-sm text-muted-foreground">{plan.follow_up_plan.initial_follow_up || '—'}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium">Routine Follow-ups</Label>
                        <p className="text-sm text-muted-foreground">{plan.follow_up_plan.routine_follow_ups || '—'}</p>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="medications" className="mt-4">
                {renderMedications()}
              </TabsContent>

              <TabsContent value="procedures" className="mt-4">
                {renderProcedures()}
              </TabsContent>

              <TabsContent value="safety" className="mt-4">
                {renderSafetyConsiderations()}
              </TabsContent>

              <TabsContent value="refinement" className="mt-4 space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <RefreshCw className="w-5 h-5 text-blue-600" />
                      Refine Treatment Plan
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="refinement-notes" className="text-sm font-medium">
                        Clinical Refinement Notes
                      </Label>
                      <Textarea
                        id="refinement-notes"
                        placeholder="Describe specific areas for improvement, clinical concerns, or alternative approaches..."
                        value={refinementNotes}
                        onChange={(e) => setRefinementNotes(e.target.value)}
                        className="mt-2"
                        rows={4}
                      />
                    </div>

                    <div>
                      <Label className="text-sm font-medium">Focus Areas for Refinement</Label>
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        {focusAreaOptions.map((area) => (
                          <div key={area} className="flex items-center space-x-2">
                            <Checkbox
                              id={area}
                              checked={selectedFocusAreas.includes(area)}
                              onCheckedChange={(checked) => handleFocusAreaChange(area, !!checked)}
                            />
                            <Label htmlFor={area} className="text-sm cursor-pointer">
                              {area}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button
                      onClick={handleRefinePlan}
                      disabled={isRefining || !refinementNotes.trim() || selectedFocusAreas.length === 0}
                      className="w-full"
                    >
                      {isRefining ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Refining Plan...
                        </>
                      ) : (
                        <>
                          <Brain className="w-4 h-4 mr-2" />
                          Refine Treatment Plan
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
            </div>
          </Tabs>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t flex-wrap">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>

          {/* Generate Prescription — uses the saved diagnosis + medications */}
          {plan.medications.length > 0 && (
            <Button
              variant="outline"
              className="border-primary text-primary hover:bg-primary/10"
              onClick={() => setShowQuickRx(true)}
            >
              <FileText className="w-4 h-4 mr-2" />
              Generate Prescription
            </Button>
          )}
          
          {/* Show save/approve button for unsaved drafts (id is null) or draft status */}
          {(!planId || treatmentPlan?.approval_status === 'draft') && (
            <Button 
              className="bg-green-600 hover:bg-green-700"
              disabled={isSaving}
              onClick={async () => {
                setIsSaving(true);
                try {
                  // Get current user for doctor_id
                  const { data: { user } } = await supabase.auth.getUser();
                  if (!user) throw new Error('Not authenticated');
                  
                  // Check for existing pending/draft treatment for this session
                  let existingTreatmentId = null;
                  if (sessionId) {
                    const { data: existingTreatment } = await supabase
                      .from('treatment_suggestions')
                      .select('id')
                      .eq('session_id', sessionId)
                      .in('approval_status', ['pending', 'draft'])
                      .order('created_at', { ascending: false })
                      .limit(1)
                      .maybeSingle();
                    
                    existingTreatmentId = existingTreatment?.id;
                  }
                  
                  const treatmentData = {
                    patient_id: patientId,
                    doctor_id: doctorId,
                    session_id: sessionId,
                    treatment_context: analysisType,
                    suggested_treatments: treatmentPlan.suggested_treatments || treatmentPlan,
                    approval_status: 'approved'
                  };
                  
                  if (existingTreatmentId) {
                    // Update existing treatment
                    const { error } = await supabase
                      .from('treatment_suggestions')
                      .update(treatmentData)
                      .eq('id', existingTreatmentId);
                    
                    if (error) throw error;
                  } else {
                    // Insert new treatment
                    const { error } = await supabase
                      .from('treatment_suggestions')
                      .insert(treatmentData);
                    
                    if (error) throw error;
                  }
                  
                  toast({
                    title: "✅ Treatment Approved",
                    description: "Treatment plan has been saved and approved successfully",
                  });
                  
                  onClose();
                  onPlanRefined?.(treatmentPlan);
                } catch (error) {
                  console.error('Error saving treatment plan:', error);
                  toast({
                    title: "❌ Save Failed",
                    description: "Failed to save treatment plan. Please try again.",
                    variant: "destructive"
                  });
                } finally {
                  setIsSaving(false);
                }
              }}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Save & Approve Treatment
                </>
              )}
            </Button>
          )}
          
          {/* Show approve/reject buttons for pending treatments */}
          {treatmentPlan?.approval_status === 'pending' && planId && (
            <>
              <Button 
                variant="outline"
                onClick={() => setShowRefinement(true)}
                className="border-blue-600 text-blue-600 hover:bg-blue-50"
              >
                <Brain className="w-4 h-4 mr-2" />
                Modify Plan
              </Button>
              <Button 
                variant="outline"
                onClick={async () => {
                  try {
                    const { data: updatedRows, error: updErr } = await supabase
                      .from('treatment_suggestions')
                      .update({ approval_status: 'rejected' })
                      .eq('id', planId)
                      .select('id');
                    if (updErr) throw updErr;
                    if (!updatedRows?.length) throw new Error('You do not have permission to change this plan.');
                    
                    toast({
                      title: "Treatment Rejected",
                      description: "Treatment plan has been rejected",
                    });
                    
                    onClose();
                  } catch (error) {
                    console.error('Error rejecting plan:', error);
                    toast({
                      title: "❌ Rejection Failed",
                      description: "Failed to reject treatment plan",
                      variant: "destructive"
                    });
                  }
                }}
                className="border-red-600 text-red-600 hover:bg-red-50"
              >
                <AlertTriangle className="w-4 h-4 mr-2" />
                Reject Plan
              </Button>
              <Button 
                className="bg-green-600 hover:bg-green-700"
                onClick={async () => {
                  try {
                    const { data: updatedRows, error: updErr } = await supabase
                      .from('treatment_suggestions')
                      .update({ approval_status: 'approved' })
                      .eq('id', planId)
                      .select('id');
                    if (updErr) throw updErr;
                    if (!updatedRows?.length) throw new Error('You do not have permission to change this plan.');
                    
                    toast({
                      title: "✅ Treatment Approved",
                      description: "Treatment plan has been approved successfully",
                    });
                    
                    onClose();
                  } catch (error) {
                    console.error('Error approving plan:', error);
                    toast({
                      title: "❌ Approval Failed",
                      description: "Failed to approve treatment plan",
                      variant: "destructive"
                    });
                  }
                }}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Approve Plan
              </Button>
            </>
          )}
        </div>
      </DialogContent>
      {showQuickRx && (
        <QuickPrescriptionDialog
          open={showQuickRx}
          onOpenChange={setShowQuickRx}
          patientId={patientId}
          patientName={''}
          doctorId={doctorId}
          sessionId={sessionId}
          reportType={analysisType}
          diagnosisFromAnalysis={plan.diagnosisText || ''}
        />
      )}
    </Dialog>
  );
};