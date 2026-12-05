import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import {
  Users,
  Megaphone,
  Calendar,
  Bell,
  RefreshCcw,
  Phone,
  MessageSquare,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';

const MarketingStaffDashboard = () => {
  const navigate = useNavigate();
  const { staffProfile } = useStaffAuth();

  const { data: stats } = useQuery({
    queryKey: ['marketing-staff-stats', staffProfile?.clinic_id, staffProfile?.branch_id],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];

      const [appointmentsResult, broadcastsResult] = await Promise.all([
        supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', staffProfile!.clinic_id)
          .eq('branch_id', staffProfile!.branch_id)
          .eq('appointment_date', today)
          .eq('status', 'scheduled'),

        supabase
          .from('broadcast_messages')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', staffProfile!.clinic_id)
          .eq('status', 'sent')
          .gte('sent_at', `${today}T00:00:00`),
      ]);

      return {
        todayAppointments: appointmentsResult.count || 0,
        broadcastsSentToday: broadcastsResult.count || 0,
      };
    },
    enabled: !!staffProfile?.clinic_id,
  });

  const quickActions = [
    {
      title: 'Patient Directory',
      description: 'View and search patients for outreach',
      icon: Users,
      color: 'bg-blue-500/10 text-blue-600',
      onClick: () => navigate('/staff/front-desk'),
    },
    {
      title: 'Send Broadcast',
      description: 'Send SMS, WhatsApp, or Email campaigns',
      icon: Megaphone,
      color: 'bg-purple-500/10 text-purple-600',
      onClick: () => navigate('/staff/whatsapp-inbox'),
    },
    {
      title: 'Book Appointment',
      description: 'View schedules & book patient appointments',
      icon: Calendar,
      color: 'bg-green-500/10 text-green-600',
      onClick: () => navigate('/staff/calendar'),
    },
    {
      title: 'Procedure Reminders',
      description: 'View & send pending procedure follow-ups',
      icon: Bell,
      color: 'bg-amber-500/10 text-amber-600',
      onClick: () => navigate('/staff/follow-ups'),
    },
    {
      title: 'Recall Campaigns',
      description: 'Re-engage lapsed patients with targeted campaigns',
      icon: RefreshCcw,
      color: 'bg-pink-500/10 text-pink-600',
      onClick: () => navigate('/staff/follow-ups'),
    },
    {
      title: 'Voice Calling',
      description: 'Call patients directly from the browser',
      icon: Phone,
      color: 'bg-teal-500/10 text-teal-600',
      onClick: () => navigate('/staff/front-desk'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="sr-only">Marketing & CRM Dashboard</h1>
        <p className="text-muted-foreground">
          Manage patient outreach, campaigns, and appointments
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-500/10">
                <Calendar className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.todayAppointments || 0}</p>
                <p className="text-sm text-muted-foreground">Today's Appointments</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-purple-500/10">
                <MessageSquare className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.broadcastsSentToday || 0}</p>
                <p className="text-sm text-muted-foreground">Broadcasts Sent Today</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-500/10">
                <TrendingUp className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">—</p>
                <p className="text-sm text-muted-foreground">Conversion Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((action) => (
            <Card
              key={action.title}
              className="cursor-pointer hover:shadow-md transition-shadow group"
              onClick={action.onClick}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-lg ${action.color}`}>
                      <action.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{action.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {action.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-1" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Tips */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-base">Marketing Best Practices</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>• Use <strong>Broadcasts</strong> for promotional campaigns and announcements</p>
          <p>• Set up <strong>Recall Campaigns</strong> to re-engage patients who haven't visited recently</p>
          <p>• Use <strong>Procedure Reminders</strong> for follow-up appointment scheduling</p>
          <p>• Check <strong>Daily Tasks</strong> for assigned outreach activities</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default MarketingStaffDashboard;