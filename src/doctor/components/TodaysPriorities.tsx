import { useClinic } from '@/hooks/useClinic';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Clock, AlertTriangle, Calendar, CheckCircle2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

interface Priority {
  id: string;
  type: 'follow_up' | 'pending_approval' | 'overdue_session' | 'review_needed';
  title: string;
  description: string;
  urgency: 'high' | 'medium' | 'low';
  dueDate?: string;
  patientName?: string;
  actionUrl: string;
}

export const TodaysPriorities: React.FC<{ doctorId: string }> = ({ doctorId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [priorities, setPriorities] = useState<Priority[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadPriorities();
  }, [doctorId, clinicId]);

  const loadPriorities = async () => {
    setPriorities([]);
    if (!clinicId) { setLoading(false); return; }
    try {
      const today = new Date().toISOString().split('T')[0];
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // Load follow-ups due today or overdue
      const { data: followUps } = await supabase
        .from('follow_up_schedules')
        .select(`
          *,
          profiles!patient_id(full_name), patient_scan_sessions!inner(clinic_id)
        `)
        .eq('doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId)
        .eq('status', 'scheduled')
        .lte('scheduled_date', nextWeek);

      // Load pending treatment approvals
      const { data: pendingApprovals } = await supabase
        .from('treatment_suggestions')
        .select(`
          *,
          profiles!patient_id(full_name)
        `)
        .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
        .eq('approval_status', 'pending')
        .limit(5);

      // Load active sessions that need attention
      const { data: activeSessions } = await supabase
        .from('patient_scan_sessions')
        .select(`
          *,
          profiles!patient_id(full_name)
        `)
        .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
        .eq('session_status', 'active')
        .lt('completion_percentage', 100)
        .limit(3);

      const prioritiesList: Priority[] = [];

      // Process follow-ups
      followUps?.forEach(followUp => {
        const isOverdue = new Date(followUp.scheduled_date) < new Date();
        prioritiesList.push({
          id: followUp.id,
          type: 'follow_up',
          title: isOverdue ? 'Overdue Follow-up' : 'Scheduled Follow-up',
          description: `${followUp.profiles?.full_name || 'Patient'} - ${followUp.follow_up_type}`,
          urgency: isOverdue ? 'high' : 'medium',
          dueDate: followUp.scheduled_date,
          patientName: followUp.profiles?.full_name,
          actionUrl: `/doctor/workflow/follow-ups/${followUp.id}`
        });
      });

      // Process pending approvals
      pendingApprovals?.forEach(approval => {
        prioritiesList.push({
          id: approval.id,
          type: 'pending_approval',
          title: 'Treatment Approval Needed',
          description: `${approval.profiles?.full_name || 'Patient'} - AI treatment suggestion`,
          urgency: 'high',
          patientName: approval.profiles?.full_name,
          actionUrl: `/doctor/workflow/approvals/${approval.id}`
        });
      });

      // Process active sessions
      activeSessions?.forEach(session => {
        prioritiesList.push({
          id: session.id,
          type: 'review_needed',
          title: 'Session In Progress',
          description: `${session.profiles?.full_name || 'Patient'} - ${Math.round(session.completion_percentage)}% complete`,
          urgency: 'medium',
          patientName: session.profiles?.full_name,
          actionUrl: `/doctor/workflow/sessions/${session.id}`
        });
      });

      // Sort by urgency and date
      prioritiesList.sort((a, b) => {
        const urgencyOrder = { high: 3, medium: 2, low: 1 };
        return urgencyOrder[b.urgency] - urgencyOrder[a.urgency];
      });

      if (currentClinic.current !== clinicId) return;
      setPriorities(prioritiesList.slice(0, 6));
    } catch (error) {
      console.error('Error loading priorities:', error);
    } finally {
      setLoading(false);
    }
  };

  const getUrgencyIcon = (urgency: string) => {
    switch (urgency) {
      case 'high': return (
        <div className="p-2 rounded-lg bg-scoring-critical/10 border border-scoring-critical/20">
          <AlertTriangle className="w-4 h-4 text-scoring-critical" />
        </div>
      );
      case 'medium': return (
        <div className="p-2 rounded-lg bg-scoring-average/10 border border-scoring-average/20">
          <Clock className="w-4 h-4 text-scoring-average" />
        </div>
      );
      default: return (
        <div className="p-2 rounded-lg bg-muted border border-border">
          <Calendar className="w-4 h-4 text-muted-foreground" />
        </div>
      );
    }
  };

  const getUrgencyBadge = (urgency: string) => {
    switch (urgency) {
      case 'high': return <Badge className="bg-scoring-critical text-white text-xs">Urgent</Badge>;
      case 'medium': return <Badge className="bg-scoring-average text-white text-xs">Medium</Badge>;
      default: return <Badge variant="outline" className="text-xs">Low</Badge>;
    }
  };

  if (loading) {
    return (
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">Today's Priorities</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-border shadow-sm bg-card h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-scoring-average" />
          <div>
            <CardTitle className="text-lg font-semibold text-foreground">Today's Priorities</CardTitle>
            <p className="text-sm text-muted-foreground">Urgent items</p>
          </div>
          {priorities.length > 0 && (
            <Badge className="bg-scoring-critical text-white text-xs ml-auto">{priorities.length}</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        {priorities.length === 0 ? (
          <div className="text-center py-6">
            <div className="w-12 h-12 rounded-full bg-scoring-excellent/10 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6 text-scoring-excellent" />
            </div>
            <h3 className="font-medium text-foreground mb-1">All caught up!</h3>
            <p className="text-muted-foreground text-sm">No urgent priorities today.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {priorities.slice(0, 4).map((priority) => (
              <div
                key={priority.id}
                className="group p-3 bg-muted/30 rounded-lg border border-border hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => navigate(priority.actionUrl)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <div className="flex-shrink-0 mt-0.5">
                      {priority.urgency === 'high' ? (
                        <AlertTriangle className="w-4 h-4 text-scoring-critical" />
                      ) : priority.urgency === 'medium' ? (
                        <Clock className="w-4 h-4 text-scoring-average" />
                      ) : (
                        <Calendar className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-foreground text-sm truncate">
                        {priority.title}
                      </h4>
                      <p className="text-xs text-muted-foreground truncate">
                        {priority.description}
                      </p>
                      {priority.dueDate && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Due: {new Date(priority.dueDate).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {getUrgencyBadge(priority.urgency)}
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        
        {priorities.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-3 text-sm"
            onClick={() => navigate('/doctor/workflow/priorities')}
          >
            View All Priorities
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
