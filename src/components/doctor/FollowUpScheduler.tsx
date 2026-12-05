import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Calendar, Plus, Clock, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface FollowUpSchedulerProps {
  sessionId: string;
  patientId: string;
  doctorId: string;
  onScheduled?: () => void;
}

export function FollowUpScheduler({ 
  sessionId, 
  patientId, 
  doctorId, 
  onScheduled 
}: FollowUpSchedulerProps) {
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [followUpType, setFollowUpType] = useState<'standard' | 'urgent' | 'extended'>('standard');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleScheduleFollowUp = async () => {
    if (!scheduledDate || !scheduledTime) {
      toast.error('Please select both date and time');
      return;
    }

    setIsLoading(true);
    try {
      const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`).toISOString();
      
      const { error } = await supabase
        .from('follow_up_schedules')
        .insert({
          doctor_id: doctorId,
          patient_id: patientId,
          baseline_session_id: sessionId,
          scheduled_date: scheduledDateTime,
          follow_up_type: followUpType,
          notes: notes || null,
          status: 'scheduled'
        });

      if (error) throw error;

      // Update the session with follow-up status
      await supabase
        .from('patient_scan_sessions')
        .update({
          follow_up_status: 'scheduled',
          follow_up_date: scheduledDateTime
        })
        .eq('id', sessionId);

      toast.success('Follow-up scheduled successfully');
      onScheduled?.();
      
      // Reset form
      setScheduledDate('');
      setScheduledTime('');
      setFollowUpType('standard');
      setNotes('');
    } catch (error) {
      console.error('Error scheduling follow-up:', error);
      toast.error('Failed to schedule follow-up');
    } finally {
      setIsLoading(false);
    }
  };

  const getFollowUpTypeInfo = (type: string) => {
    switch (type) {
      case 'urgent':
        return { label: 'Urgent', color: 'text-red-600', description: 'Requires immediate attention' };
      case 'extended':
        return { label: 'Extended', color: 'text-blue-600', description: 'Long-term monitoring' };
      default:
        return { label: 'Standard', color: 'text-green-600', description: 'Regular follow-up' };
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Calendar className="w-5 h-5 mr-2" />
          Schedule Follow-up
        </CardTitle>
        <CardDescription>
          Schedule a follow-up session to monitor patient progress
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="followup-date">Date</Label>
            <Input
              id="followup-date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div>
            <Label htmlFor="followup-time">Time</Label>
            <Input
              id="followup-time"
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="followup-type">Follow-up Type</Label>
          <Select value={followUpType} onValueChange={(value: 'standard' | 'urgent' | 'extended') => setFollowUpType(value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select follow-up type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">
                <div className="flex items-center">
                  <Clock className="w-4 h-4 mr-2 text-green-600" />
                  <span>Standard - Regular follow-up</span>
                </div>
              </SelectItem>
              <SelectItem value="urgent">
                <div className="flex items-center">
                  <AlertCircle className="w-4 h-4 mr-2 text-red-600" />
                  <span>Urgent - Immediate attention needed</span>
                </div>
              </SelectItem>
              <SelectItem value="extended">
                <div className="flex items-center">
                  <Calendar className="w-4 h-4 mr-2 text-blue-600" />
                  <span>Extended - Long-term monitoring</span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
          {followUpType && (
            <p className={`text-sm mt-1 ${getFollowUpTypeInfo(followUpType).color}`}>
              {getFollowUpTypeInfo(followUpType).description}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="followup-notes">Notes (Optional)</Label>
          <Textarea
            id="followup-notes"
            placeholder="Add any specific instructions or notes for the follow-up session..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
          />
        </div>

        <Button 
          onClick={handleScheduleFollowUp}
          disabled={isLoading}
          className="w-full"
        >
          <Plus className="w-4 h-4 mr-2" />
          {isLoading ? 'Scheduling...' : 'Schedule Follow-up'}
        </Button>
      </CardContent>
    </Card>
  );
}