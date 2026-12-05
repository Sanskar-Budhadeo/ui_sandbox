import { useClinic } from '@/hooks/useClinic';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Calendar, Clock, User, ArrowRight, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ScheduleItem {
  id: string;
  type: 'follow_up' | 'session' | 'review';
  title: string;
  patientName: string;
  date: string;
  time?: string;
  status: string;
  actionUrl: string;
}

interface UpcomingScheduleProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const UpcomingSchedule: React.FC<UpcomingScheduleProps> = ({ 
  doctorId,
  selectedBranchId = 'all'
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const currentClinic = useRef(clinicId);
  currentClinic.current = clinicId;
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadUpcomingSchedule();
  }, [doctorId, selectedBranchId, clinicId]);

  const loadUpcomingSchedule = async () => {
    setSchedule([]);
    if (!clinicId) { setLoading(false); return; }
    try {
      const today = new Date();
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const scheduleItems: ScheduleItem[] = [];

      // Build branch-aware query
      const buildBranchQuery = (baseQuery: any) => {
        if (selectedBranchId && selectedBranchId !== 'all') {
          return baseQuery.eq('branch_id', selectedBranchId);
        }
        return baseQuery;
      };

      // Load upcoming follow-ups
      const { data: followUps } = await buildBranchQuery(
        supabase
          .from('follow_up_schedules')
          .select(`
            *,
            profiles!patient_id(full_name), patient_scan_sessions!inner(clinic_id)
          `)
          .eq('doctor_id', doctorId).eq('patient_scan_sessions.clinic_id', clinicId)
          .eq('status', 'scheduled')
          .gte('scheduled_date', today.toISOString().split('T')[0])
          .lte('scheduled_date', nextWeek.toISOString().split('T')[0])
      )
        .order('scheduled_date', { ascending: true });

      followUps?.forEach(followUp => {
        scheduleItems.push({
          id: followUp.id,
          type: 'follow_up',
          title: `${followUp.follow_up_type} Follow-up`,
          patientName: followUp.profiles?.full_name || 'Patient',
          date: followUp.scheduled_date,
          status: followUp.status,
          actionUrl: `/doctor/workflow/follow-ups/${followUp.id}`
        });
      });

      // Load active sessions that might need attention
      const { data: activeSessions } = await buildBranchQuery(
        supabase
          .from('patient_scan_sessions')
          .select(`
            *,
            profiles!patient_id(full_name)
          `)
          .eq('doctor_id', doctorId).eq('clinic_id', clinicId)
          .eq('session_status', 'active')
      )
        .order('updated_at', { ascending: true })
        .limit(3);

      activeSessions?.forEach(session => {
        scheduleItems.push({
          id: session.id,
          type: 'session',
          title: `Continue ${session.session_type}`,
          patientName: session.profiles?.full_name || 'Patient',
          date: session.updated_at.split('T')[0],
          status: `${Math.round(session.completion_percentage)}% complete`,
          actionUrl: `/doctor/workflow/sessions/${session.id}`
        });
      });

      // Sort by date
      scheduleItems.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      if (currentClinic.current !== clinicId) return;
      setSchedule(scheduleItems.slice(0, 6));

    } catch (error) {
      console.error('Error loading upcoming schedule:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'follow_up': return <Calendar className="w-4 h-4 text-blue-500" />;
      case 'session': return <Clock className="w-4 h-4 text-green-500" />;
      case 'review': return <User className="w-4 h-4 text-purple-500" />;
      default: return <Calendar className="w-4 h-4 text-gray-500" />;
    }
  };

  const getTypeBadge = (type: string, status: string) => {
    switch (type) {
      case 'follow_up': 
        return <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">Follow-up</Badge>;
      case 'session': 
        return <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">Session</Badge>;
      case 'review': 
        return <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">Review</Badge>;
      default: 
        return <Badge variant="outline" className="text-xs">Scheduled</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    
    return date.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  if (loading) {
    return (
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">Upcoming Schedule</CardTitle>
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
    <Card className="border border-gray-200 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
          <Calendar className="w-5 h-5 mr-2 text-gray-700" />
          Upcoming Schedule
          {schedule.length > 0 && (
            <Badge variant="secondary" className="ml-auto">{schedule.length}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {schedule.length === 0 ? (
          <div className="text-center py-4">
            <Calendar className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-600 mb-3">No upcoming appointments</p>
            <Button
              variant="outline"
              size="sm"
              className="border-gray-300 hover:bg-gray-50"
              onClick={() => navigate('/doctor/calendar')}
            >
              <Plus className="w-4 h-4 mr-2" />
              Schedule Session
            </Button>
          </div>
        ) : (
          schedule.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
              onClick={() => navigate(item.actionUrl)}
            >
              <div className="flex items-center space-x-3 flex-1 min-w-0">
                {getTypeIcon(item.type)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {item.title}
                    </p>
                    {getTypeBadge(item.type, item.status)}
                  </div>
                  <p className="text-xs text-gray-600 truncate">
                    {item.patientName}
                  </p>
                  <p className="text-xs text-gray-500">
                    {item.status}
                  </p>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-medium text-gray-900">
                  {formatDate(item.date)}
                </p>
                <ArrowRight className="w-4 h-4 text-gray-400 ml-auto mt-1" />
              </div>
            </div>
          ))
        )}
        
        {schedule.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-4 border-gray-300 hover:bg-gray-50"
            onClick={() => navigate('/doctor/calendar')}
          >
            View Full Schedule
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
