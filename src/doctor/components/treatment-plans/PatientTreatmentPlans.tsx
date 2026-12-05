import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Plus, Calendar, ChevronRight, Loader2, Package, CheckCircle2, Clock, AlertCircle, Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { supabase } from '@/integrations/supabase/client';
import { TreatmentPlanBuilder } from './TreatmentPlanBuilder';
import { toast } from 'sonner';

interface TreatmentPlan {
  id: string;
  plan_name: string;
  plan_type: string;
  package_id: string | null;
  total_sessions: number;
  completed_sessions: number;
  frequency_type: string;
  billing_type: string;
  total_price: number;
  paid_amount: number;
  start_date: string;
  end_date: string | null;
  plan_status: string;
  notes: string | null;
  created_at: string;
  package_name?: string;
}

interface PlanSession {
  id: string;
  session_number: number;
  scheduled_date: string | null;
  session_status: string;
  procedure_id: string | null;
  appointment_id: string | null;
  clinic_procedures?: { procedure_name: string } | null;
}

interface PatientTreatmentPlansProps {
  patientId: string;
  patientName: string;
  clinicId?: string | null;
  doctorId?: string | null;
}

export function PatientTreatmentPlans({ patientId, patientName, clinicId: clinicIdProp, doctorId }: PatientTreatmentPlansProps) {
  const { clinic } = useClinic();
  const clinicId = clinicIdProp || clinic?.id;
  const [plans, setPlans] = useState<TreatmentPlan[]>([]);
  const [planSessions, setPlanSessions] = useState<Record<string, PlanSession[]>>({});
  const [loading, setLoading] = useState(true);
  const [builderOpen, setBuilderOpen] = useState(false);

  useEffect(() => {
    fetchPlans();
  }, [patientId, clinicId]);

  const fetchPlans = async () => {
    if (!clinicId) { setPlans([]); setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('patient_treatment_plans')
        .select('*')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      // Fetch package names for plans with package_id
      const plansWithPkgNames = data || [];
      const packageIds = plansWithPkgNames.flatMap(p => p.package_id ? [p.package_id] : []);
      let packageMap: Record<string, string> = {};
      
      if (packageIds.length > 0) {
        const { data: pkgData } = await supabase
          .from('treatment_packages')
          .select('id, package_name')
          .in('id', packageIds).eq('clinic_id', clinicId);
        if (pkgData) {
          packageMap = Object.fromEntries(pkgData.map(p => [p.id, p.package_name]));
        }
      }
      
      const enrichedPlans = plansWithPkgNames.map(p => ({
        ...p,
        package_name: p.package_id ? packageMap[p.package_id] : undefined
      }));
      
      setPlans(enrichedPlans as TreatmentPlan[]);

      if (data && data.length > 0) {
        const sessionsMap: Record<string, PlanSession[]> = {};
        
        for (const plan of data) {
          const { data: sessions } = await supabase
            .from('plan_sessions')
            .select(`
              *,
              clinic_procedures(procedure_name)
            `)
            .eq('plan_id', plan.id)
            .order('session_number');
          
          sessionsMap[plan.id] = sessions || [];
        }
        
        setPlanSessions(sessionsMap);
      }
    } catch (error) {
      console.error('Error fetching treatment plans:', error);
      toast.error('Failed to load treatment plans');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string | null | undefined) => {
    const styles: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: any; label: string }> = {
      active:        { variant: 'default',     icon: Clock,         label: 'Active' },
      in_progress:   { variant: 'default',     icon: Clock,         label: 'In progress' },
      pending:       { variant: 'outline',     icon: Clock,         label: 'Pending' },
      completed:     { variant: 'secondary',   icon: CheckCircle2,  label: 'Completed' },
      paused:        { variant: 'outline',     icon: AlertCircle,   label: 'Paused' },
      modified:      { variant: 'outline',     icon: AlertCircle,   label: 'Modified' },
      cancelled:     { variant: 'destructive', icon: AlertCircle,   label: 'Cancelled' },
      discontinued:  { variant: 'destructive', icon: AlertCircle,   label: 'Discontinued' },
    };
    const key = (status ?? '').toString().trim().toLowerCase();
    const config = key ? styles[key] : undefined;
    const fallbackLabel = key ? key.replace(/_/g, ' ') : 'Unknown';
    const resolved = config ?? { variant: 'outline' as const, icon: AlertCircle, label: fallbackLabel };
    const Icon = resolved.icon;

    return (
      <Badge variant={resolved.variant} className="capitalize gap-1">
        <Icon className="h-3 w-3" />
        {resolved.label}
      </Badge>
    );
  };

  const getSessionStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />;
      case 'scheduled':
        return <Clock className="h-4 w-4 text-muted-foreground" />;
      case 'missed':
        return <AlertCircle className="h-4 w-4 text-scoring-poor" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Treatment Plans</h3>
          <p className="text-sm text-muted-foreground">
            Multi-session treatment packages for {patientName}
          </p>
        </div>
        <Button onClick={() => setBuilderOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Plan
        </Button>
      </div>

      {plans.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h4 className="font-medium mb-2">No treatment plans yet</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Create a multi-session treatment plan from existing packages or build a custom one
            </p>
            <Button onClick={() => setBuilderOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Treatment Plan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Accordion type="single" collapsible className="space-y-2">
          {plans.map((plan) => {
            const sessions = planSessions[plan.id] || [];
            const sessionMetrics = {
              total: plan.total_sessions ?? sessions.length ?? 0,
              completed: plan.completed_sessions ?? sessions.filter(
                (session) => session.session_status === 'completed'
              ).length,
            };
            const progress = sessionMetrics.total > 0 
              ? (sessionMetrics.completed / sessionMetrics.total) * 100 
              : 0;

            return (
              <AccordionItem key={plan.id} value={plan.id} className="border rounded-lg">
                <AccordionTrigger className="px-4 hover:no-underline">
                  <div className="flex items-center justify-between w-full mr-4">
                    <div className="flex items-center gap-3">
                      <Package className="h-5 w-5 text-muted-foreground" />
                      <div className="text-left">
                        <div className="font-medium flex items-center gap-2">
                          {plan.plan_name}
                          {plan.package_id && (
                            <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20 gap-1">
                              <Gift className="h-3 w-3" />
                              {plan.package_name || 'Package'}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Started {format(new Date(plan.start_date), 'MMM d, yyyy')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-sm font-medium">
                          {sessionMetrics.completed}/{sessionMetrics.total} sessions
                        </div>
                        <Progress value={progress} className="w-24 h-2" />
                      </div>
                      {getStatusBadge(plan.plan_status)}
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <div className="space-y-4">
                    {/* Plan Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Frequency:</span>{' '}
                        <span className="font-medium capitalize">{plan.frequency_type}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Billing:</span>{' '}
                        <span className="font-medium capitalize">{plan.billing_type.replace('_', ' ')}</span>
                      </div>
                      {plan.billing_type === 'upfront' && (
                        <div>
                          <span className="text-muted-foreground">Price:</span>{' '}
                          <span className="font-medium">₹{plan.total_price.toLocaleString()}</span>
                        </div>
                      )}
                    </div>

                    {/* Sessions Progress */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Sessions progress</span>
                        <span className="text-muted-foreground">
                          {sessionMetrics.completed}/{sessionMetrics.total} sessions ({Math.round(progress)}%)
                        </span>
                      </div>
                      <Progress value={progress} className="h-2" />
                      <p className="text-xs text-muted-foreground">
                        {sessionMetrics.total === 0
                          ? 'No sessions scheduled yet'
                          : sessionMetrics.completed >= sessionMetrics.total
                          ? 'All sessions completed'
                          : `${sessionMetrics.total - sessionMetrics.completed} remaining`}
                      </p>
                    </div>

                    {/* Sessions List */}
                    <div className="space-y-2">
                      <h5 className="text-sm font-medium">Sessions</h5>
                      <div className="space-y-1">
                        {sessions.map((session) => (
                          <div
                            key={session.id}
                            className="flex items-center justify-between p-2 rounded-lg bg-muted/30"
                          >
                            <div className="flex items-center gap-3">
                              {getSessionStatusIcon(session.session_status)}
                              <span className="text-sm font-medium">
                                Session {session.session_number}
                              </span>
                              {session.clinic_procedures && (
                                <Badge variant="outline" className="text-xs">
                                  {session.clinic_procedures.procedure_name}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              {session.scheduled_date && (
                                <span>{format(new Date(session.scheduled_date), 'MMM d, yyyy')}</span>
                              )}
                              <Badge variant="secondary" className="capitalize text-xs">
                                {session.session_status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {plan.notes && (
                      <div className="text-sm">
                        <span className="text-muted-foreground">Notes:</span> {plan.notes}
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}

      <TreatmentPlanBuilder
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        patientId={patientId}
        patientName={patientName}
        onPlanCreated={fetchPlans}
        clinicId={clinicId}
        doctorId={doctorId}
      />
    </div>
  );
}
