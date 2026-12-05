import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar, Clock, User, Search, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

interface FollowUpSchedule {
  id: string;
  patient_id: string;
  baseline_session_id: string;
  scheduled_date: string;
  follow_up_type: string;
  status: string;
  reminder_sent: boolean;
  notes: string;
  created_at: string;
  patient: {
    full_name: string;
  };
}

export function FollowUpList() {
  const { user } = useDoctorAuth();
  const [followUps, setFollowUps] = useState<FollowUpSchedule[]>([]);
  const [filteredFollowUps, setFilteredFollowUps] = useState<FollowUpSchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    if (user?.id) {
      loadFollowUps();
    }
  }, [user?.id]);

  useEffect(() => {
    filterFollowUps();
  }, [followUps, searchTerm, statusFilter, typeFilter]);

  const loadFollowUps = async () => {
    try {
      const { data, error } = await supabase
        .from('follow_up_schedules')
        .select(`
          *,
          patient:profiles!follow_up_schedules_patient_id_fkey(
            full_name
          )
        `)
        .eq('doctor_id', user?.id)
        .order('scheduled_date', { ascending: true });

      if (error) throw error;
      setFollowUps(data || []);
    } catch (error) {
      console.error('Error loading follow-ups:', error);
      toast.error('Failed to load follow-ups');
    } finally {
      setIsLoading(false);
    }
  };

  const filterFollowUps = () => {
    let filtered = followUps;

    if (searchTerm) {
      filtered = filtered.filter(followUp =>
        followUp.patient.full_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(followUp => followUp.status === statusFilter);
    }

    if (typeFilter !== 'all') {
      filtered = filtered.filter(followUp => followUp.follow_up_type === typeFilter);
    }

    setFilteredFollowUps(filtered);
  };

  const updateFollowUpStatus = async (followUpId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('follow_up_schedules')
        .update({ status: newStatus })
        .eq('id', followUpId);

      if (error) throw error;

      toast.success(`Follow-up marked as ${newStatus}`);
      loadFollowUps();
    } catch (error) {
      console.error('Error updating follow-up status:', error);
      toast.error('Failed to update follow-up status');
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      scheduled: { variant: 'default' as const, icon: Clock, label: 'Scheduled' },
      completed: { variant: 'secondary' as const, icon: CheckCircle, label: 'Completed' },
      cancelled: { variant: 'destructive' as const, icon: XCircle, label: 'Cancelled' },
      overdue: { variant: 'destructive' as const, icon: AlertCircle, label: 'Overdue' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.scheduled;
    const IconComponent = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center">
        <IconComponent className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  const getTypeBadge = (type: string) => {
    const typeConfig = {
      standard: { color: 'bg-blue-100 text-blue-800', label: 'Standard' },
      urgent: { color: 'bg-red-100 text-red-800', label: 'Urgent' },
      extended: { color: 'bg-green-100 text-green-800', label: 'Extended' }
    };

    const config = typeConfig[type as keyof typeof typeConfig] || typeConfig.standard;

    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
  };

  const isOverdue = (scheduledDate: string) => {
    return new Date(scheduledDate) < new Date() && followUps.find(f => f.scheduled_date === scheduledDate)?.status === 'scheduled';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Calendar className="w-5 h-5 mr-2" />
            Follow-up Schedule
          </CardTitle>
          <CardDescription>
            Manage and track patient follow-up appointments
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search by patient name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="extended">Extended</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Follow-up List */}
          <div className="space-y-4">
            {filteredFollowUps.map((followUp) => (
              <Card key={followUp.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{followUp.patient.full_name}</h3>
                        <p className="text-sm text-gray-600">
                          {new Date(followUp.scheduled_date).toLocaleDateString()} at{' '}
                          {new Date(followUp.scheduled_date).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {getTypeBadge(followUp.follow_up_type)}
                      {getStatusBadge(
                        isOverdue(followUp.scheduled_date) ? 'overdue' : followUp.status
                      )}
                    </div>
                  </div>

                  {followUp.notes && (
                    <div className="bg-gray-50 p-3 rounded-lg mb-3">
                      <p className="text-sm"><strong>Notes:</strong> {followUp.notes}</p>
                    </div>
                  )}

                  <div className="flex space-x-2">
                    {followUp.status === 'scheduled' && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => updateFollowUpStatus(followUp.id, 'completed')}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Mark Completed
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateFollowUpStatus(followUp.id, 'cancelled')}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredFollowUps.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p>No follow-ups found</p>
              <p className="text-sm">
                {searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Schedule follow-ups from your active sessions'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}