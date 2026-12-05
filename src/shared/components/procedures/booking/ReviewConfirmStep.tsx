import React from 'react';
import { Card } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { User, Stethoscope, Calendar, Bell, MapPin, FileText } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface ReviewConfirmStepProps {
  bookingData: any;
  onConfirm?: () => void;
}

export const ReviewConfirmStep: React.FC<ReviewConfirmStepProps> = ({ bookingData, onConfirm }) => {
  const { data: patient } = useQuery({
    queryKey: ['patient', bookingData.patient_id],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, email, phone')
        .eq('id', bookingData.patient_id)
        .single();
      return data;
    },
    enabled: !!bookingData.patient_id
  });

  const { data: procedure } = useQuery({
    queryKey: ['procedure', bookingData.procedure_id],
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_procedures')
        .select('*')
        .eq('id', bookingData.procedure_id)
        .single();
      return data;
    },
    enabled: !!bookingData.procedure_id
  });

  const { data: branch } = useQuery({
    queryKey: ['branch', bookingData.branch_id],
    queryFn: async () => {
      if (!bookingData.branch_id) return null;
      const { data } = await supabase
        .from('clinic_branches')
        .select('branch_name')
        .eq('id', bookingData.branch_id)
        .single();
      return data;
    },
    enabled: !!bookingData.branch_id
  });

  const getIntervalDays = () => {
    switch (bookingData.session_frequency) {
      case 'daily': return 1;
      case 'every_2_days': return 2;
      case 'weekly': return 7;
      case 'biweekly': return 14;
      case 'custom': return bookingData.custom_interval_days || 7;
      default: return 7;
    }
  };

  const generateSessionDates = () => {
    const sessions = [];
    let date = new Date(bookingData.start_date);
    const intervalDays = getIntervalDays();

    for (let i = 1; i <= Math.min(bookingData.total_sessions, 10); i++) {
      sessions.push(format(date, 'MMM dd, yyyy'));
      date = addDays(date, intervalDays);
    }

    return sessions;
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Surgical': return 'bg-red-100 text-red-800';
      case 'Cosmetic': return 'bg-purple-100 text-purple-800';
      case 'Therapeutic': return 'bg-blue-100 text-blue-800';
      case 'Diagnostic': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-1">
      <div>
        <h3 className="text-sm font-semibold mb-0.5">Review & Confirm</h3>
        <p className="text-[11px] text-muted-foreground">Please review all details</p>
      </div>

      {/* Patient Info - Compact Header */}
      <Card className="p-1.5">
        {patient && (
          <p className="text-[11px] flex items-center gap-1">
            <User className="w-3 h-3 text-primary" />
            <span className="font-medium">{patient.full_name}</span>
            {patientContactEmail(patient.email) && <span className="text-muted-foreground">• {patientContactEmail(patient.email)}</span>}
            {patient.phone && <span className="text-muted-foreground">• {patient.phone}</span>}
          </p>
        )}
      </Card>

      {/* 3-Column Grid: Procedure | Schedule | Reminders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
        {/* Column 1: Procedure Details */}
        <Card className="p-1.5">
          <div className="flex items-center gap-1 mb-1">
            <Stethoscope className="w-3 h-3 text-primary" />
            <h4 className="font-medium text-xs">Procedure</h4>
          </div>
          {procedure && (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="font-medium text-xs">{procedure.procedure_name}</p>
                <Badge className={`${getCategoryColor(procedure.procedure_category)} text-[10px] py-0 px-1.5`}>
                  {procedure.procedure_category}
                </Badge>
              </div>
              <p className="text-[11px]"><span className="font-medium">Duration:</span> {procedure.duration_minutes} min</p>
            </div>
          )}
        </Card>

        {/* Column 2: Schedule */}
        <Card className="p-1.5">
          <div className="flex items-center gap-1 mb-1">
            <Calendar className="w-3 h-3 text-primary" />
            <h4 className="font-medium text-xs">Schedule</h4>
          </div>
          <div className="text-[11px] space-y-0">
            <p><span className="font-medium">{bookingData.total_sessions}</span> sessions • <span className="font-medium">{format(new Date(bookingData.start_date), 'MMM dd')}</span> {bookingData.start_time || '10:00'}</p>
            <p className="text-muted-foreground">{bookingData.session_frequency.replace('_', ' ')}</p>
            {branch && <p className="text-muted-foreground">{branch.branch_name}</p>}
            <div className="mt-1 text-[10px] text-muted-foreground space-y-0">
              {generateSessionDates().slice(0, 2).map((date, idx) => (
                <p key={idx}>S{idx + 1}: {date}</p>
              ))}
              {bookingData.total_sessions > 2 && (
                <p>+{bookingData.total_sessions - 2} more</p>
              )}
            </div>
          </div>
        </Card>

        {/* Column 3: Reminders */}
        <Card className="p-1.5">
          <div className="flex items-center gap-1 mb-1">
            <Bell className="w-3 h-3 text-primary" />
            <h4 className="font-medium text-xs">Reminders</h4>
          </div>
          <div className="text-[11px] space-y-0">
            {bookingData.reminders.pre_procedure && <p>✓ Pre-procedure</p>}
            {bookingData.reminders.session_reminder && <p>✓ Session alerts</p>}
            {bookingData.reminders.daily_care && (
              <p>✓ Daily care ({bookingData.reminders.daily_care_days}d)</p>
            )}
            {!bookingData.reminders.pre_procedure && !bookingData.reminders.session_reminder && !bookingData.reminders.daily_care && (
              <p className="text-muted-foreground">None</p>
            )}
            {bookingData.notes && (
              <div className="mt-1 pt-1 border-t">
                <p className="font-medium text-[10px] mb-0.5 flex items-center gap-1">
                  <FileText className="w-2.5 h-2.5" />
                  Notes
                </p>
                <p className="text-muted-foreground text-[10px] line-clamp-2">{bookingData.notes}</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
export default ReviewConfirmStep;
