import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  Users, 
  Calendar, 
  FileText, 
  Activity,
  Plus,
  Clock,
  CheckCircle,
  AlertTriangle,
  Heart,
  Stethoscope,
  ArrowRight,
  TrendingUp
} from 'lucide-react';
import { timedQuery, startPageLoad, endPageLoad } from '@/lib/perf/queryTimer';

interface WorkflowStats {
  activePatients: number;
  pendingSessions: number;
  completedSessions: number;
  pendingApprovals: number;
}

export default function DoctorWorkflowDashboard() {
  const { user, doctorProfile, loading } = useDoctorAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<WorkflowStats>({
    activePatients: 0,
    pendingSessions: 0,
    completedSessions: 0,
    pendingApprovals: 0
  });

  useEffect(() => {
    if (user?.id) {
      startPageLoad('Doctor Workflow Dashboard');
      loadWorkflowStats();
    }
  }, [user?.id]);

  const loadWorkflowStats = async () => {
    if (!user) return;

    try {
      const clinicId = await doctorClinicId(user.id);
      // All four counts run in parallel instead of sequentially — the page used
      // to wait on four round trips one after the other.
      const [patients, pending, completed, approvals] = await timedQuery(
        'doctor-workflow.counts',
        () => Promise.all([
        supabase
          .from('clinic_patient_relationships')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .eq('relationship_status', 'active'),
        supabase
          .from('patient_scan_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', user.id)
          .eq('clinic_id', clinicId)
          .eq('session_status', 'active'),
        supabase
          .from('patient_scan_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', user.id)
          .eq('clinic_id', clinicId)
          .eq('session_status', 'completed'),
        supabase
          .from('treatment_suggestions')
          .select('id', { count: 'exact', head: true })
          .eq('doctor_id', user.id)
          .eq('clinic_id', clinicId)
          .eq('approval_status', 'pending'),
        ]),
        'metrics'
      );

      setStats({
        activePatients: patients.count || 0,
        pendingSessions: pending.count || 0,
        completedSessions: completed.count || 0,
        pendingApprovals: approvals.count || 0
      });

    } catch (error) {
      console.error('Error loading workflow stats:', error);
    } finally {
      endPageLoad();
    }
  };

  const workflowSteps = [
    {
      title: "Patient Management",
      description: "Manage your patients and create new sessions",
      icon: Users,
      action: () => navigate('/doctor/workflow/patients'),
      color: "bg-blue-500",
      gradient: "from-blue-500 to-blue-600",
      count: stats.activePatients,
      priority: "normal"
    },
    {
      title: "Active Sessions",
      description: "Monitor ongoing scan sessions",
      icon: Activity,
      action: () => navigate('/doctor/workflow/sessions'),
      color: "bg-green-500",
      gradient: "from-green-500 to-green-600",
      count: stats.pendingSessions,
      priority: "normal"
    },
    {
      title: "Pending Approvals",
      description: "Review and approve AI treatment suggestions",
      icon: AlertTriangle,
      action: () => navigate('/doctor/workflow/approvals'),
      color: "bg-orange-500",
      gradient: "from-orange-500 to-orange-600",
      count: stats.pendingApprovals,
      priority: stats.pendingApprovals > 0 ? "urgent" : "normal"
    },
    {
      title: "Completed Sessions",
      description: "View completed sessions and reports",
      icon: CheckCircle,
      action: () => navigate('/doctor/workflow/completed'),
      color: "bg-purple-500",
      gradient: "from-purple-500 to-purple-600",
      count: stats.completedSessions,
      priority: "normal"
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="text-gray-600">Loading your medical dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Enhanced Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
              <Stethoscope className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">Medical Workflow Dashboard</h1>
              <p className="text-blue-100 mt-1">
                Welcome back, Dr. {doctorProfile?.clinic_name || '.'} • Complete patient care workflow
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Workflow Steps */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {workflowSteps.map((step, index) => {
            const IconComponent = step.icon;
            return (
              <Card 
                key={index}
                className={`hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:-translate-y-1 ${
                  step.priority === 'urgent' ? 'ring-2 ring-orange-200' : ''
                }`}
                onClick={step.action}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${step.gradient} flex items-center justify-center shadow-lg`}>
                      <IconComponent className="w-7 h-7 text-white" />
                    </div>
                    <div className="text-right">
                      <Badge 
                        variant={step.priority === 'urgent' ? 'destructive' : 'secondary'} 
                        className="text-lg font-bold px-3 py-1"
                      >
                        {step.count}
                      </Badge>
                      {step.priority === 'urgent' && (
                        <p className="text-xs text-orange-600 mt-1 font-medium">Needs attention</p>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <h3 className="font-semibold text-gray-900 mb-2 text-lg">{step.title}</h3>
                  <p className="text-sm text-gray-600 mb-3">{step.description}</p>
                  <div className="flex items-center text-blue-600 text-sm font-medium">
                    <span>Manage</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Quick Actions */}
        <Card className="mb-8 shadow-lg">
          <CardHeader className="bg-gradient-to-r from-green-50 to-blue-50">
            <CardTitle className="flex items-center text-xl">
              <Heart className="w-6 h-6 mr-3 text-red-500" />
              Quick Actions
            </CardTitle>
            <CardDescription className="text-base">
              Start common workflows with a single click
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Button 
                onClick={() => navigate('/doctor/workflow/patients')}
                className="h-20 flex flex-col items-center justify-center bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white shadow-lg"
                size="lg"
              >
                <Plus className="w-6 h-6 mb-2" />
                <span className="font-semibold">New Baseline Session</span>
              </Button>
              <Button 
                variant="outline"
                onClick={() => navigate('/doctor/workflow/sessions/active')}
                className="h-20 flex flex-col items-center justify-center border-2 border-blue-200 hover:bg-blue-50"
                size="lg"
              >
                <Clock className="w-6 h-6 mb-2 text-blue-600" />
                <span className="font-semibold">Continue Session</span>
              </Button>
              <Button 
                variant="outline"
                onClick={() => navigate('/doctor/workflow/approvals')}
                className="h-20 flex flex-col items-center justify-center border-2 border-orange-200 hover:bg-orange-50"
                size="lg"
              >
                <FileText className="w-6 h-6 mb-2 text-orange-600" />
                <span className="font-semibold">Review Approvals</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Workflow Process Overview */}
        <Card className="shadow-lg">
          <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50">
            <CardTitle className="flex items-center text-xl">
              <TrendingUp className="w-6 h-6 mr-3 text-purple-600" />
              Complete Workflow Process
            </CardTitle>
            <CardDescription className="text-base">
              Your comprehensive patient care journey from consultation to treatment
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div>
                <h4 className="font-semibold mb-6 text-lg text-gray-900 flex items-center">
                  <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                  Session Workflow
                </h4>
                <div className="space-y-4">
                  {[
                    "Select Patient & Create Session",
                    "Choose Scan Categories",
                    "Capture Analysis Profiles", 
                    "Generate AI Reports"
                  ].map((step, index) => (
                    <div key={index} className="flex items-center space-x-4 p-3 bg-blue-50 rounded-lg">
                      <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                        {index + 1}
                      </div>
                      <span className="font-medium text-gray-900">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="font-semibold mb-6 text-lg text-gray-900 flex items-center">
                  <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                  Treatment Workflow
                </h4>
                <div className="space-y-4">
                  {[
                    "Review AI Treatment Suggestions",
                    "Doctor Approval & Modifications",
                    "Timeline & History Update",
                    "Complete & Save Session"
                  ].map((step, index) => (
                    <div key={index} className="flex items-center space-x-4 p-3 bg-green-50 rounded-lg">
                      <div className="w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                        {index + 5}
                      </div>
                      <span className="font-medium text-gray-900">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
