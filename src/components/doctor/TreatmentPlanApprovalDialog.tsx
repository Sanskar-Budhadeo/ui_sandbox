import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  Clock, 
  Target,
  Activity,
  User,
  FileText,
  Heart,
  Pill,
  Calendar,
  Edit3
} from 'lucide-react';

interface TreatmentRecommendation {
  id: string;
  type: 'medication' | 'procedure' | 'lifestyle' | 'follow_up';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  duration?: string;
  frequency?: string;
  instructions?: string;
  expected_outcome?: string;
  rationale?: string;
  approved?: boolean;
  notes?: string;
}

interface TreatmentPlanApprovalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  recommendations: TreatmentRecommendation[];
  patientId: string;
  doctorId: string;
  sessionId: string;
  reportId: string;
  reportType: 'facial' | 'hair' | 'skin';
  onApprovalComplete: (treatmentPlanId: string) => void;
}

export const TreatmentPlanApprovalDialog: React.FC<TreatmentPlanApprovalDialogProps> = ({
  isOpen,
  onClose,
  recommendations,
  patientId,
  doctorId,
  sessionId,
  reportId,
  reportType,
  onApprovalComplete
}) => {
  const [editedRecommendations, setEditedRecommendations] = useState<TreatmentRecommendation[]>(
    recommendations.map(rec => ({ ...rec, approved: true }))
  );
  const [planName, setPlanName] = useState(`${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Treatment Plan`);
  const [planNotes, setPlanNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const toggleApproval = (id: string) => {
    setEditedRecommendations(prev => 
      prev.map(rec => 
        rec.id === id ? { ...rec, approved: !rec.approved } : rec
      )
    );
  };

  const updateRecommendation = (id: string, field: keyof TreatmentRecommendation, value: string) => {
    setEditedRecommendations(prev => 
      prev.map(rec => 
        rec.id === id ? { ...rec, [field]: value } : rec
      )
    );
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-scoring-critical bg-red-50';
      case 'medium': return 'text-scoring-average bg-yellow-50';
      case 'low': return 'text-scoring-good bg-green-50';
      default: return 'text-scoring-neutral bg-gray-50';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'medication': return <Pill className="w-4 h-4" />;
      case 'procedure': return <Activity className="w-4 h-4" />;
      case 'lifestyle': return <Heart className="w-4 h-4" />;
      case 'follow_up': return <Calendar className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    
    try {
      const approvedRecommendations = editedRecommendations.filter(rec => rec.approved);
      
      if (approvedRecommendations.length === 0) {
        toast({
          title: "No Recommendations Selected",
          description: "Please approve at least one recommendation to create a treatment plan.",
          variant: "destructive",
        });
        return;
      }

      // Create treatment plan in treatment_suggestions
      const { data: treatmentPlan, error: planError } = await supabase
        .from('treatment_suggestions')
        .insert({
          treatment_type: reportType,
          doctor_id: doctorId,
          patient_id: patientId,
          session_id: sessionId,
          baseline_report_id: reportId,
          suggested_treatments: {
            recommendations: approvedRecommendations.map(rec => ({
              id: rec.id,
              type: rec.type,
              title: rec.title,
              description: rec.description,
              priority: rec.priority,
              duration: rec.duration,
              frequency: rec.frequency,
              instructions: rec.instructions,
              expected_outcome: rec.expected_outcome,
              rationale: rec.rationale,
              notes: rec.notes
            })),
            ai_generated: true,
            report_type: reportType,
            report_id: reportId
          },
          doctor_approved_treatments: {
            recommendations: approvedRecommendations.map(rec => ({
              id: rec.id,
              type: rec.type,
              title: rec.title,
              description: rec.description,
              priority: rec.priority,
              duration: rec.duration,
              frequency: rec.frequency,
              instructions: rec.instructions,
              expected_outcome: rec.expected_outcome,
              rationale: rec.rationale,
              notes: rec.notes
            })),
            ai_generated: true,
            report_type: reportType,
            report_id: reportId
          },
          plan_details: {
            target_improvement: 70,
            evaluation_criteria: approvedRecommendations.map(rec => rec.expected_outcome).filter(Boolean)
          },
          approval_status: 'approved',
          start_date: new Date().toISOString().split('T')[0],
          duration_weeks: 12 // Default duration
        })
        .select()
        .single();

      if (planError) throw planError;

      // Update session to link with treatment plan
      const { error: sessionError } = await supabase
        .from('patient_scan_sessions')
        .update({ 
          session_notes: planNotes || `Treatment plan created with ${approvedRecommendations.length} recommendations` 
        })
        .eq('id', sessionId);

      if (sessionError) throw sessionError;

      toast({
        title: "Treatment Plan Created",
        description: `Successfully created treatment plan with ${approvedRecommendations.length} approved recommendations.`,
      });

      onApprovalComplete(treatmentPlan.id);
      onClose();
    } catch (error) {
      console.error('Error creating treatment plan:', error);
      toast({
        title: "Creation Failed",
        description: "Failed to create treatment plan. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const approvedCount = editedRecommendations.filter(rec => rec.approved).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" />
            Review & Approve Treatment Plan
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full pr-4">
            <div className="space-y-6">
              {/* Plan Overview */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Treatment Plan Overview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="plan-name">Plan Name</Label>
                      <Input
                        id="plan-name"
                        value={planName}
                        onChange={(e) => setPlanName(e.target.value)}
                        placeholder="Enter treatment plan name"
                      />
                    </div>
                    <div>
                      <Label>Approved Recommendations</Label>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-primary">
                          {approvedCount} of {editedRecommendations.length} selected
                        </Badge>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <Label htmlFor="plan-notes">Plan Notes (Optional)</Label>
                    <Textarea
                      id="plan-notes"
                      value={planNotes}
                      onChange={(e) => setPlanNotes(e.target.value)}
                      placeholder="Add any additional notes about this treatment plan..."
                      rows={3}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Recommendations */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">AI-Generated Recommendations</h3>
                
                {editedRecommendations.map((recommendation) => (
                  <Card key={recommendation.id} className={`transition-all ${
                    recommendation.approved ? 'ring-2 ring-green-200 bg-green-50/30' : 'bg-gray-50'
                  }`}>
                    <CardHeader className="pb-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          {getTypeIcon(recommendation.type)}
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium">{recommendation.title}</h4>
                              <Badge variant="outline" className={getPriorityColor(recommendation.priority)}>
                                {recommendation.priority}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 mt-1">{recommendation.description}</p>
                          </div>
                        </div>
                        <Button
                          variant={recommendation.approved ? "default" : "outline"}
                          size="sm"
                          onClick={() => toggleApproval(recommendation.id)}
                          className={recommendation.approved ? "bg-green-600 hover:bg-green-700" : ""}
                        >
                          {recommendation.approved ? (
                            <CheckCircle className="w-4 h-4 mr-2" />
                          ) : (
                            <XCircle className="w-4 h-4 mr-2" />
                          )}
                          {recommendation.approved ? 'Approved' : 'Approve'}
                        </Button>
                      </div>
                    </CardHeader>
                    
                    {recommendation.approved && (
                      <CardContent className="pt-0">
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {recommendation.duration && (
                              <div>
                                <Label>Duration</Label>
                                <Input
                                  value={recommendation.duration}
                                  onChange={(e) => updateRecommendation(recommendation.id, 'duration', e.target.value)}
                                  placeholder="e.g., 4 weeks"
                                />
                              </div>
                            )}
                            {recommendation.frequency && (
                              <div>
                                <Label>Frequency</Label>
                                <Input
                                  value={recommendation.frequency}
                                  onChange={(e) => updateRecommendation(recommendation.id, 'frequency', e.target.value)}
                                  placeholder="e.g., twice daily"
                                />
                              </div>
                            )}
                          </div>
                          
                          {recommendation.instructions && (
                            <div>
                              <Label>Instructions</Label>
                              <Textarea
                                value={recommendation.instructions}
                                onChange={(e) => updateRecommendation(recommendation.id, 'instructions', e.target.value)}
                                placeholder="Detailed instructions for the patient..."
                                rows={2}
                              />
                            </div>
                          )}
                          
                          {recommendation.expected_outcome && (
                            <div>
                              <Label>Expected Outcome</Label>
                              <Textarea
                                value={recommendation.expected_outcome}
                                onChange={(e) => updateRecommendation(recommendation.id, 'expected_outcome', e.target.value)}
                                placeholder="What should the patient expect from this treatment..."
                                rows={2}
                              />
                            </div>
                          )}
                          
                          <div>
                            <Label>Doctor Notes</Label>
                            <Textarea
                              value={recommendation.notes || ''}
                              onChange={(e) => updateRecommendation(recommendation.id, 'notes', e.target.value)}
                              placeholder="Add your own notes about this recommendation..."
                              rows={2}
                            />
                          </div>
                        </div>
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          </ScrollArea>
        </div>

        <DialogFooter className="flex-shrink-0 pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || approvedCount === 0}
            className="bg-primary hover:bg-primary/90"
          >
            {isSubmitting ? 'Creating Plan...' : `Create Treatment Plan (${approvedCount} items)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};