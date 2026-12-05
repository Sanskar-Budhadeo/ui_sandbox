import { useClinic } from '@/hooks/useClinic';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { Activity, FileText, Users, Calendar, ArrowRight, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ActivityItem {
  id: string;
  type: 'session_completed' | 'analysis_generated' | 'patient_added' | 'follow_up_scheduled' | 'procedure_session';
  title: string;
  description: string;
  timestamp: string;
  patientName?: string;
  actionUrl?: string;
}

interface SessionWithProfile {
  id: string;
  patient_id: string;
  updated_at: string;
  session_status: string;
  session_type: string;
  profiles: {
    full_name: string;
  } | null;
}

interface RelationshipWithProfile {
  id: string;
  patient_id: string;
  created_at: string;
  profiles: {
    full_name: string;
  } | null;
}

interface FollowUpWithProfile {
  id: string;
  patient_id: string;
  created_at: string;
  follow_up_type: string;
  profiles: {
    full_name: string;
  } | null;
}

interface RecentActivityProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const RecentActivity: React.FC<RecentActivityProps> = ({ 
  doctorId, 
  selectedBranchId = 'all' 
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadRecentActivity();
  }, [doctorId, selectedBranchId, clinicId]);

  const loadRecentActivity = async () => {
    setActivities([]);
    if (!clinicId) { setLoading(false); return; }
    try {
      const activitiesList: ActivityItem[] = [];

      // Build branch-aware query
      const buildBranchQuery = (baseQuery: any) => {
        if (selectedBranchId && selectedBranchId !== 'all') {
          return baseQuery.eq('branch_id', selectedBranchId);
        }
        return baseQuery;
      };

      // Load recent completed sessions
      const { data: completedSessions } = await buildBranchQuery(
        supabase
          .from('patient_scan_sessions')
          .select(`
            id,
            patient_id,
            updated_at,
            session_status,
            session_type,
            profiles!patient_id(full_name)
          `)
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .eq('session_status', 'completed')
      )
        .order('updated_at', { ascending: false })
        .limit(3);

      (completedSessions as SessionWithProfile[])?.forEach(session => {
        activitiesList.push({
          id: session.id,
          type: 'session_completed',
          title: 'Session Completed',
          description: `${session.profiles?.full_name || 'Patient'} - ${session.session_type}`,
          timestamp: session.updated_at,
          patientName: session.profiles?.full_name,
          actionUrl: `/doctor/workflow/sessions/${session.id}`
        });
      });

      // Load recent analyses from sessions
      const { data: recentAnalyses } = await buildBranchQuery(
        supabase
          .from('patient_scan_sessions')
          .select(`
            id,
            patient_id,
            updated_at,
            session_type,
            profiles!patient_id(full_name)
          `)
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .eq('session_status', 'completed')
      )
        .order('updated_at', { ascending: false })
        .limit(3);

      (recentAnalyses as SessionWithProfile[])?.forEach(session => {
        activitiesList.push({
          id: session.id,
          type: 'analysis_generated',
          title: 'Analysis Generated',
          description: `${session.profiles?.full_name || 'Patient'} - ${session.session_type} analysis completed`,
          timestamp: session.updated_at,
          patientName: session.profiles?.full_name,
          actionUrl: `/doctor/workflow/sessions/${session.id}`
        });
      });

      // Load recent patient additions
      const { data: recentPatients } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          id,
          patient_id,
          created_at,
          profiles!patient_id(full_name)
        `)
        .eq('registered_by_doctor_id', doctorId).eq('clinic_id', clinicId)
        .eq('relationship_status', 'active')
        .order('created_at', { ascending: false })
        .limit(2);

      (recentPatients as RelationshipWithProfile[])?.forEach(relationship => {
        activitiesList.push({
          id: relationship.id,
          type: 'patient_added',
          title: 'New Patient Added',
          description: `${relationship.profiles?.full_name || 'Patient'} joined your practice`,
          timestamp: relationship.created_at,
          patientName: relationship.profiles?.full_name,
          actionUrl: `/doctor/patient/${relationship.patient_id}`
        });
      });

      // Load recent follow-ups scheduled
      const { data: recentFollowUps } = await buildBranchQuery(
        supabase
          .from('follow_up_schedules')
          .select(`
            id,
            patient_id,
            created_at,
            follow_up_type,
            profiles!patient_id(full_name), patient_scan_sessions!inner(clinic_id)
          `)
          .eq('doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId)
      )
        .order('created_at', { ascending: false })
        .limit(2);

      (recentFollowUps as FollowUpWithProfile[])?.forEach(followUp => {
        activitiesList.push({
          id: followUp.id,
          type: 'follow_up_scheduled',
          title: 'Follow-up Scheduled',
          description: `${followUp.profiles?.full_name || 'Patient'} - ${followUp.follow_up_type}`,
          timestamp: followUp.created_at,
          patientName: followUp.profiles?.full_name,
          actionUrl: `/doctor/workflow/follow-ups/${followUp.id}`
        });
      });

      // Load recent procedure sessions
      const { data: procedureSessions } = await buildBranchQuery(
        supabase
          .from('procedure_sessions')
          .select(`
            id,
            session_number,
            checked_in_at,
            status,
            booking:procedure_bookings!inner(
              patient_id,
              patient:profiles!procedure_bookings_patient_id_fkey(
                full_name
              ),
              procedure:clinic_procedures!inner(
                procedure_name,
                doctor_id, clinic_id
              )
            )
          `)
          .eq('booking.doctor_id', doctorId).eq('booking.procedure.clinic_id', clinicId)
          .eq('status', 'checked_in')
      )
        .order('checked_in_at', { ascending: false })
        .limit(5);

      procedureSessions?.forEach((session: any) => {
        if (session.checked_in_at) {
          activitiesList.push({
            id: session.id,
            type: 'procedure_session',
            title: 'Procedure Session',
            description: `${session.booking?.patient?.full_name || 'Patient'} - ${session.booking?.procedure?.procedure_name || 'Procedure'} (Session ${session.session_number})`,
            timestamp: session.checked_in_at,
            patientName: session.booking?.patient?.full_name,
            actionUrl: `/doctor/procedures`
          });
        }
      });

      // Sort by timestamp descending (most recent first) and take most recent 8
      activitiesList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      if (currentClinic.current !== clinicId) return;
      setActivities(activitiesList.slice(0, 8));

    } catch (error) {
      console.error('Error loading recent activity:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'session_completed': return <FileText className="w-4 h-4 text-green-500" />;
      case 'analysis_generated': return <TrendingUp className="w-4 h-4 text-blue-500" />;
      case 'patient_added': return <Users className="w-4 h-4 text-purple-500" />;
      case 'follow_up_scheduled': return <Calendar className="w-4 h-4 text-orange-500" />;
      case 'procedure_session': return <Calendar className="w-4 h-4 text-cyan-500" />;
      default: return <Activity className="w-4 h-4 text-gray-500" />;
    }
  };

  const getActivityBadge = (type: string) => {
    switch (type) {
      case 'session_completed': return <Badge variant="secondary" className="text-xs bg-green-100 text-green-700">Completed</Badge>;
      case 'analysis_generated': return <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">Generated</Badge>;
      case 'patient_added': return <Badge variant="secondary" className="text-xs bg-purple-100 text-purple-700">New</Badge>;
      case 'follow_up_scheduled': return <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-700">Scheduled</Badge>;
      case 'procedure_session': return <Badge variant="secondary" className="text-xs bg-cyan-100 text-cyan-700">Checked In</Badge>;
      default: return <Badge variant="outline" className="text-xs">Activity</Badge>;
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-2/3 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-gray-200 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
          <Activity className="w-5 h-5 mr-2 text-gray-700" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {activities.length === 0 ? (
          <div className="text-center py-4">
            <Activity className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-600">No recent activity</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 border-gray-300 hover:bg-gray-50"
              onClick={() => navigate('/doctor/patients')}
            >
              <Users className="w-4 h-4 mr-2" />
              Add Patient
            </Button>
          </div>
        ) : (
          activities.map((activity) => (
            <div
              key={activity.id}
              className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg transition-colors cursor-pointer"
              onClick={() => activity.actionUrl && navigate(activity.actionUrl)}
            >
              <div className="flex items-center space-x-3 flex-1 min-w-0">
                {getActivityIcon(activity.type)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {activity.title}
                    </p>
                    {getActivityBadge(activity.type)}
                  </div>
                  <p className="text-xs text-gray-600 truncate">
                    {activity.description}
                  </p>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-xs text-gray-500">
                  {formatTimestamp(activity.timestamp)}
                </p>
                {activity.actionUrl && (
                  <ArrowRight className="w-3 h-3 text-gray-400 ml-auto mt-1" />
                )}
              </div>
            </div>
          ))
        )}
        
        {activities.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-4 border-gray-300 hover:bg-gray-50"
            onClick={() => navigate('/doctor/workflow/activity')}
          >
            View All Activity
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
