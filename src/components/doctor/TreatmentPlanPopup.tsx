import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Heart, 
  Calendar, 
  Clock,
  Pill, 
  Stethoscope, 
  Target, 
  FileText,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
  Eye,
  Power,
  RefreshCw
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { TreatmentPlanModal } from './TreatmentPlanModal';

interface TreatmentPlan {
  id: string;
  patient_id: string;
  doctor_id: string;
  session_id?: string;
  baseline_session_id?: string;
  treatment_context: string;
  suggested_treatments: any;
  doctor_approved_treatments?: any;
  duration_weeks?: number;
  plan_details?: any;
  success_metrics?: any;
  approval_status: string;
  created_at: string;
  updated_at: string;
}

interface TreatmentPlanPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  doctorId: string;
  patientName?: string;
}

export const TreatmentPlanPopup: React.FC<TreatmentPlanPopupProps> = ({
  open,
  onOpenChange,
  patientId,
  doctorId,
  patientName
}) => {
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<TreatmentPlan | null>(null);
  const [treatmentModalOpen, setTreatmentModalOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      loadTreatmentPlans();
    }
  }, [open, patientId, doctorId]);

  const loadTreatmentPlans = async () => {
    if (!patientId || !doctorId) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('treatment_suggestions')
        .select('*')
        .eq('patient_id', patientId)
        .eq('doctor_id', doctorId)
        .in('approval_status', ['approved', 'pending', 'completed'])
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTreatmentPlans(data || []);
    } catch (error) {
      console.error('Error loading treatment plans:', error);
      toast({
        title: "Error",
        description: "Failed to load treatment plans",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleViewPlan = (plan: TreatmentPlan) => {
    setSelectedPlan(plan);
    setTreatmentModalOpen(true);
  };

  const handleDeactivatePlan = async (planId: string) => {
    try {
      const { error } = await supabase
        .from('treatment_suggestions')
        .update({
          approval_status: 'deactivated',
          updated_at: new Date().toISOString()
        })
        .eq('id', planId);

      if (error) throw error;

      toast({
        title: "Treatment Plan Deactivated",
        description: "The treatment plan has been deactivated successfully.",
      });

      loadTreatmentPlans();
    } catch (error) {
      console.error('Error deactivating plan:', error);
      toast({
        title: "Error",
        description: "Failed to deactivate treatment plan",
        variant: "destructive",
      });
    }
  };

  const handleReactivatePlan = async (planId: string) => {
    try {
      // First deactivate all other active plans for this patient
      await supabase
        .from('treatment_suggestions')
        .update({ approval_status: 'deactivated' })
        .eq('patient_id', patientId)
        .eq('approval_status', 'approved');

      // Then activate the selected plan
      const { error } = await supabase
        .from('treatment_suggestions')
        .update({
          approval_status: 'approved',
          updated_at: new Date().toISOString()
        })
        .eq('id', planId);

      if (error) throw error;

      toast({
        title: "Treatment Plan Activated",
        description: "The treatment plan is now active.",
      });

      loadTreatmentPlans();
    } catch (error) {
      console.error('Error reactivating plan:', error);
      toast({
        title: "Error",
        description: "Failed to activate treatment plan",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-100 text-green-800 border-green-200">Active</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Pending</Badge>;
      case 'completed':
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200">Completed</Badge>;
      case 'deactivated':
        return <Badge className="bg-gray-100 text-gray-800 border-gray-200">Deactivated</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return <Heart className="w-4 h-4 text-green-600" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-600" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-blue-600" />;
      case 'deactivated':
        return <AlertCircle className="w-4 h-4 text-gray-600" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getTreatmentTypeLabel = (context: string) => {
    switch (context?.toLowerCase()) {
      case 'baseline':
      case 'facial':
        return 'Facial Analysis';
      case 'hair':
        return 'Hair Analysis';
      case 'skin':
        return 'Skin Analysis';
      default:
        return 'Comprehensive';
    }
  };

  const getPlanSummary = (plan: TreatmentPlan) => {
    const treatments = plan.doctor_approved_treatments || plan.suggested_treatments;
    if (!treatments) return 'No treatment details available';

    // Handle different treatment plan formats
    if (treatments.aiRecommendations?.treatmentPlan) {
      const goals = treatments.aiRecommendations.treatmentGoals;
      const goalCount = (goals?.shortTerm?.length || 0) + (goals?.longTerm?.length || 0);
      const medCount = treatments.aiRecommendations.treatmentPlan.medications?.length || 0;
      const procCount = treatments.aiRecommendations.treatmentPlan.procedures?.length || 0;
      
      return `${goalCount} goals, ${medCount} medications, ${procCount} procedures`;
    } else {
      const goalCount = treatments.goals?.length || 0;
      const medCount = treatments.medications?.length || 0;
      const procCount = treatments.procedures?.length || 0;
      
      return `${goalCount} goals, ${medCount} medications, ${procCount} procedures`;
    }
  };

  const activePlans = treatmentPlans.filter(p => p.approval_status === 'approved');
  const pendingPlans = treatmentPlans.filter(p => p.approval_status === 'pending');
  const completedPlans = treatmentPlans.filter(p => p.approval_status === 'completed');

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="h-8 w-8 p-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <DialogTitle className="text-xl font-semibold">
                Treatment Plans - {patientName || 'Patient'}
              </DialogTitle>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto min-h-0 p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <Tabs defaultValue="active" className="w-full">
                <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
                  <TabsTrigger value="active" className="flex items-center gap-2">
                    <Heart className="w-4 h-4" />
                    Active ({activePlans.length})
                  </TabsTrigger>
                  <TabsTrigger value="pending" className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Pending ({pendingPlans.length})
                  </TabsTrigger>
                  <TabsTrigger value="completed" className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Completed ({completedPlans.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="active" className="space-y-4 mt-6">
                  {activePlans.length > 0 ? (
                    activePlans.map((plan) => (
                      <Card key={plan.id} className="border-l-4 border-l-green-500">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <div>
                              <CardTitle className="flex items-center gap-2">
                                {getStatusIcon(plan.approval_status)}
                                {getTreatmentTypeLabel(plan.treatment_context)} Treatment Plan
                              </CardTitle>
                              <p className="text-sm text-muted-foreground mt-1">
                                {getPlanSummary(plan)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {getStatusBadge(plan.approval_status)}
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                Created {new Date(plan.created_at).toLocaleDateString()}
                              </div>
                              {plan.duration_weeks && (
                                <div className="flex items-center gap-1">
                                  <Clock className="w-4 h-4" />
                                  {plan.duration_weeks} weeks
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleViewPlan(plan)}
                              >
                                <Eye className="w-3 h-3 mr-1" />
                                View Details
                              </Button>
                              <Button 
                                size="sm" 
                                variant="destructive"
                                onClick={() => handleDeactivatePlan(plan.id)}
                              >
                                <Power className="w-3 h-3 mr-1" />
                                Deactivate
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card>
                      <CardContent className="py-12 text-center">
                        <Heart className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-lg font-semibold mb-2">No Active Treatment Plans</h3>
                        <p className="text-muted-foreground">
                          No active treatment plans found for this patient.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="pending" className="space-y-4 mt-6">
                  {pendingPlans.length > 0 ? (
                    pendingPlans.map((plan) => (
                      <Card key={plan.id} className="border-l-4 border-l-yellow-500">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <div>
                              <CardTitle className="flex items-center gap-2">
                                {getStatusIcon(plan.approval_status)}
                                {getTreatmentTypeLabel(plan.treatment_context)} Treatment Plan
                              </CardTitle>
                              <p className="text-sm text-muted-foreground mt-1">
                                {getPlanSummary(plan)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {getStatusBadge(plan.approval_status)}
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                Created {new Date(plan.created_at).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleViewPlan(plan)}
                              >
                                <Eye className="w-3 h-3 mr-1" />
                                Review
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card>
                      <CardContent className="py-12 text-center">
                        <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-lg font-semibold mb-2">No Pending Plans</h3>
                        <p className="text-muted-foreground">
                          No pending treatment plans require approval.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="completed" className="space-y-4 mt-6">
                  {completedPlans.length > 0 ? (
                    completedPlans.map((plan) => (
                      <Card key={plan.id} className="border-l-4 border-l-blue-500">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <div>
                              <CardTitle className="flex items-center gap-2">
                                {getStatusIcon(plan.approval_status)}
                                {getTreatmentTypeLabel(plan.treatment_context)} Treatment Plan
                              </CardTitle>
                              <p className="text-sm text-muted-foreground mt-1">
                                {getPlanSummary(plan)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {getStatusBadge(plan.approval_status)}
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                Completed {new Date(plan.updated_at).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleViewPlan(plan)}
                              >
                                <Eye className="w-3 h-3 mr-1" />
                                View
                              </Button>
                              <Button 
                                size="sm" 
                                variant="secondary"
                                onClick={() => handleReactivatePlan(plan.id)}
                              >
                                <RefreshCw className="w-3 h-3 mr-1" />
                                Reactivate
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card>
                      <CardContent className="py-12 text-center">
                        <CheckCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-lg font-semibold mb-2">No Completed Plans</h3>
                        <p className="text-muted-foreground">
                          No completed treatment plans found.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Treatment Plan Detail Modal */}
      {selectedPlan && (
        <TreatmentPlanModal
          open={treatmentModalOpen}
          onOpenChange={setTreatmentModalOpen}
          patientId={selectedPlan.patient_id}
          analysisId={selectedPlan.session_id || ''}
          sessionId={selectedPlan.session_id || ''}
          mode="view"
          existingTreatmentPlan={selectedPlan}
          onTreatmentSaved={() => {
            loadTreatmentPlans();
            setTreatmentModalOpen(false);
          }}
        />
      )}
    </>
  );
};