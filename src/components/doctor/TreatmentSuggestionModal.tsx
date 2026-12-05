import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Check, X, Edit, AlertCircle, Clock, User, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface TreatmentSuggestion {
  id: string;
  suggested_treatments: any;
  approval_status: string;
  created_at: string;
  patient_id: string;
  doctor_id: string;
  session_id?: string;
}

interface TreatmentSuggestionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestion: TreatmentSuggestion | null;
  onApprove: () => void;
  onReject: () => void;
  onModify: () => void;
  readOnly?: boolean;
}

export const TreatmentSuggestionModal: React.FC<TreatmentSuggestionModalProps> = ({
  open,
  onOpenChange,
  suggestion,
  onApprove,
  onReject,
  onModify,
  readOnly = false,
}) => {
  const [doctorNotes, setDoctorNotes] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const { toast } = useToast();

  if (!suggestion) return null;

  // AI suggestions are stored nested (aiRecommendations.treatmentPlan); flatten so the
  // popup shows the real procedures/medications instead of "none" placeholders.
  const treatmentData: any = (() => {
    const raw: any = suggestion.suggested_treatments || {};
    const plan: any = raw?.aiRecommendations?.treatmentPlan || raw?.treatmentPlan || {};
    const toArr = (v: any) => (Array.isArray(v) ? v : []);
    const procs = toArr(plan.procedures ?? raw.procedures).map((p: any) => {
      const n = typeof p?.name === 'object' ? p.name : p;
      return {
        action: n?.procedure_name || n?.name || String(n ?? ''),
        timeframe: n?.frequency, instructions: n?.indication,
        priority: raw?.aiRecommendations?.urgency,
        ...(typeof n === 'object' ? n : {}),
      };
    });
    return {
      ...raw,
      ...plan,
      duration: raw.duration || plan.duration || plan.total_duration,
      immediate_actions: toArr(raw.immediate_actions ?? plan.immediate_actions).length
        ? toArr(raw.immediate_actions ?? plan.immediate_actions)
        : procs,
      medications: toArr(raw.medications ?? plan.medications ?? plan.topicals).concat(toArr(plan.oral_medications)),
    };
  })();

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      const { error } = await supabase
        .from('treatment_suggestions')
        .update({
          approval_status: 'approved',
          doctor_notes: doctorNotes,
          updated_at: new Date().toISOString()
        } as any)
        .eq('id', suggestion.id);

      if (error) throw error;

      toast({
        title: "✅ Treatment Plan Approved",
        description: "The treatment plan has been approved and is now active for this patient",
      });

      onApprove();
      onOpenChange(false);
    } catch (error) {
      console.error('Error approving treatment:', error);
      toast({
        title: "❌ Approval Failed",
        description: "Failed to approve the treatment plan",
        variant: "destructive",
      });
    } finally {
      setIsApproving(false);
    }
  };

  const handleReject = async () => {
    setIsRejecting(true);
    try {
      const { error } = await supabase
        .from('treatment_suggestions')
        .update({
          approval_status: 'rejected',
          doctor_notes: doctorNotes,
          updated_at: new Date().toISOString()
        } as any)
        .eq('id', suggestion.id);

      if (error) throw error;

      toast({
        title: "Treatment Plan Rejected",
        description: "The treatment plan has been rejected",
      });

      onReject();
      onOpenChange(false);
    } catch (error) {
      console.error('Error rejecting treatment:', error);
      toast({
        title: "❌ Rejection Failed",
        description: "Failed to reject the treatment plan",
        variant: "destructive",
      });
    } finally {
      setIsRejecting(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity?.toLowerCase()) {
      case 'critical': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'moderate': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency?.toLowerCase()) {
      case 'urgent': return 'bg-red-100 text-red-800';
      case 'semi-urgent': return 'bg-orange-100 text-orange-800';
      case 'routine': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-primary" />
            AI Treatment Recommendations - Review Required
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Header Information */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="flex items-center gap-1">
              <User className="w-3 h-3" />
              Report: {treatmentData?.report_type || 'Medical'}
            </Badge>
            <Badge variant="outline" className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(suggestion.created_at).toLocaleDateString()}
            </Badge>
            <Badge variant="outline" className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {new Date(suggestion.created_at).toLocaleTimeString()}
            </Badge>
            {treatmentData?.refinement_level && (
              <Badge className="bg-purple-100 text-purple-800">
                Refined: {treatmentData.refinement_level}
              </Badge>
            )}
            {treatmentData?.severity && (
              <Badge className={getSeverityColor(treatmentData.severity)}>
                Severity: {treatmentData.severity}
              </Badge>
            )}
            {treatmentData?.urgency && (
              <Badge className={getUrgencyColor(treatmentData.urgency)}>
                Urgency: {treatmentData.urgency}
              </Badge>
            )}
          </div>

          {/* Treatment Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Treatment Plan Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground">Duration</h4>
                  <p className="font-medium">
                    {treatmentData?.overall_duration || 
                     treatmentData?.duration || 
                     (treatmentData?.medications?.length > 0 ? 'Medication-based treatment' : 'Duration to be determined')}
                  </p>
                </div>
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground">Immediate Actions</h4>
                  <p className="font-medium">
                    {(treatmentData?.immediate_actions?.length || 0) > 0 
                      ? `${treatmentData.immediate_actions.length} action${treatmentData.immediate_actions.length !== 1 ? 's' : ''}`
                      : 'No immediate actions specified'}
                  </p>
                </div>
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground">Medications</h4>
                  <p className="font-medium">
                    {(treatmentData?.medications?.length || 0) > 0 
                      ? `${treatmentData.medications.length} medication${treatmentData.medications.length !== 1 ? 's' : ''}`
                      : 'No medications prescribed'}
                  </p>
                </div>
              </div>

              {/* Cosmetic Procedures Summary */}
              {treatmentData?.cosmetic_procedures && treatmentData.cosmetic_procedures.length > 0 && (
                <div className="pt-3 border-t">
                  <h4 className="font-medium text-sm text-muted-foreground mb-2">Cosmetic Procedures Recommended</h4>
                  <div className="flex flex-wrap gap-2">
                    {treatmentData.cosmetic_procedures.map((proc: any, index: number) => (
                      <Badge key={index} variant="secondary" className="bg-purple-100 text-purple-800">
                        {proc.procedure_name || proc.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Treatment Goals */}
          {treatmentData?.treatment_goals && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Treatment Goals</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {treatmentData.treatment_goals.map((goal: string, index: number) => (
                    <li key={index} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{goal}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Immediate Actions */}
          {treatmentData?.immediate_actions && treatmentData.immediate_actions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-orange-600" />
                  Immediate Actions Required
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {treatmentData.immediate_actions.map((action: any, index: number) => (
                    <div key={index} className="p-3 border-l-4 border-orange-400 bg-orange-50 rounded-r-lg">
                      <div className="font-medium text-orange-800">
                        {typeof action === 'string' ? action : action.action}
                      </div>
                      {typeof action === 'object' && action.timeframe && (
                        <div className="text-sm text-orange-600 mt-1">
                          <strong>Timeframe:</strong> {action.timeframe}
                        </div>
                      )}
                      {typeof action === 'object' && action.priority && (
                        <Badge className={`mt-2 ${action.priority === 'high' ? 'bg-red-100 text-red-800' : 
                          action.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                          {action.priority} priority
                        </Badge>
                      )}
                      {typeof action === 'object' && action.instructions && (
                        <div className="text-sm text-orange-700 mt-2">
                          {action.instructions}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Medications */}
          {treatmentData?.medications && treatmentData.medications.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Prescribed Medications</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {treatmentData.medications.map((med: any, index: number) => (
                    <div key={index} className="p-3 border rounded-lg">
                      <div className="font-medium">{med.generic_name}</div>
                      {med.brand_examples && (
                        <div className="text-sm text-muted-foreground">
                          Brand: {Array.isArray(med.brand_examples) ? med.brand_examples.join(', ') : med.brand_examples}
                        </div>
                      )}
                      <div className="text-sm">
                        <strong>Dosage:</strong> {med.strength} {med.pharmaceutical_form} - {med.dose}
                      </div>
                      <div className="text-sm">
                        <strong>Frequency:</strong> {med.frequency} for {med.duration}
                      </div>
                      {med.route && (
                        <div className="text-sm">
                          <strong>Route:</strong> {med.route}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Cosmetic Procedures */}
          {treatmentData?.cosmetic_procedures && treatmentData.cosmetic_procedures.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cosmetic/Aesthetic Procedures</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {treatmentData.cosmetic_procedures.map((proc: any, index: number) => (
                    <div key={index} className="p-4 border rounded-lg bg-purple-50">
                      <div className="font-medium text-purple-900">{proc.procedure_name}</div>
                      {proc.procedure_category && (
                        <Badge className="mt-1 bg-purple-200 text-purple-800">
                          {proc.procedure_category.replace('_', ' ')}
                        </Badge>
                      )}
                      {proc.indication && (
                        <div className="text-sm mt-2">
                          <strong>Purpose:</strong> {proc.indication}
                        </div>
                      )}
                      {proc.session_frequency && proc.recommended_sessions && (
                        <div className="text-sm">
                          <strong>Schedule:</strong> {proc.session_frequency}, {proc.recommended_sessions} sessions
                        </div>
                      )}
                      {proc.expected_outcomes && (
                        <div className="text-sm">
                          <strong>Expected Results:</strong> {proc.expected_outcomes}
                        </div>
                      )}
                      {proc.timeline_for_results && (
                        <div className="text-sm">
                          <strong>Timeline:</strong> {proc.timeline_for_results}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Medical Procedures */}
          {treatmentData?.procedures && treatmentData.procedures.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Medical Procedures</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {treatmentData.procedures.map((proc: any, index: number) => (
                    <div key={index} className="p-3 border rounded-lg">
                      <div className="font-medium">{proc.procedure_name}</div>
                      {proc.procedure_type && (
                        <Badge className="mt-1">
                          {proc.procedure_type}
                        </Badge>
                      )}
                      {proc.indication && (
                        <div className="text-sm mt-2">
                          <strong>Indication:</strong> {proc.indication}
                        </div>
                      )}
                      {proc.frequency && (
                        <div className="text-sm">
                          <strong>Frequency:</strong> {proc.frequency}
                        </div>
                      )}
                      {proc.clinical_setting && (
                        <div className="text-sm">
                          <strong>Setting:</strong> {proc.clinical_setting}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Follow-up Plan */}
          {treatmentData?.follow_up_plan && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Follow-up Schedule</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground">Initial Follow-up</h4>
                    <p className="text-sm">{treatmentData.follow_up_plan.initial_follow_up}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground">Routine Follow-ups</h4>
                    <p className="text-sm">{treatmentData.follow_up_plan.routine_follow_ups}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {!readOnly && <>
          {/* Doctor Notes */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Doctor's Notes (Optional)</label>
            <Textarea
              value={doctorNotes}
              onChange={(e) => setDoctorNotes(e.target.value)}
              placeholder="Add any additional notes or modifications to this treatment plan..."
              className="min-h-[100px]"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
            <Button
              onClick={handleApprove}
              disabled={isApproving || isRejecting}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {isApproving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                  Approving...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 mr-2" />
                  Approve Treatment Plan
                </>
              )}
            </Button>
            
            <Button
              variant="outline"
              onClick={onModify}
              disabled={isApproving || isRejecting}
              className="flex-1"
            >
              <Edit className="w-4 h-4 mr-2" />
              Modify Plan
            </Button>
            
            <Button
              variant="outline"
              onClick={handleReject}
              disabled={isApproving || isRejecting}
              className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
            >
              {isRejecting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                  Rejecting...
                </>
              ) : (
                <>
                  <X className="w-4 h-4 mr-2" />
                  Reject Plan
                </>
              )}
            </Button>
          </div>
          </>}
        </div>
      </DialogContent>
    </Dialog>
  );
};