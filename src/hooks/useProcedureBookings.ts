import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { istWallTimeToUtc, istReminderDay, formatReminderIST } from '@/lib/reminderTime';
import { resolveClinicId } from '@/shared/hooks/usePatientSearch';

export interface ProcedureBooking {
  id: string;
  doctor_id: string;
  patient_id: string;
  procedure_id: string;
  branch_id: string | null;
  booking_status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  start_date: string;
  end_date: string | null;
  total_sessions: number;
  completed_sessions: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProcedureSession {
  id: string;
  booking_id: string;
  session_number: number;
  scheduled_date: string;
  status: 'scheduled' | 'checked_in' | 'completed' | 'missed' | 'rescheduled';
  session_notes: string | null;
  completed_at: string | null;
  completed_by: string | null;
}

export const useProcedureBookings = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch bookings with filters
  const useBookings = (filters?: {
    patientId?: string;
    status?: string;
    branchId?: string;
  }) => {
    return useQuery({
      queryKey: ['procedure-bookings', filters],
      queryFn: async () => {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error('Not authenticated');

        let query = supabase
          .from('procedure_bookings')
          .select(`
            *,
            clinic_procedures (
              procedure_name,
              procedure_category,
              duration_minutes
            ),
            profiles!procedure_bookings_patient_id_fkey (
              full_name,
              phone,
              email
            )
          `)
          .eq('doctor_id', userData.user.id);

        if (filters?.patientId) {
          query = query.eq('patient_id', filters.patientId);
        }
        if (filters?.status) {
          query = query.eq('booking_status', filters.status);
        }
        if (filters?.branchId) {
          query = query.eq('branch_id', filters.branchId);
        }

        const { data, error } = await query.order('start_date', { ascending: false });

        if (error) throw error;
        return data;
      },
    });
  };

  // Fetch booking details with sessions
  const useBookingDetails = (bookingId: string) => {
    return useQuery({
      queryKey: ['procedure-booking-details', bookingId],
      queryFn: async () => {
        const { data, error } = await supabase
          .from('procedure_bookings')
          .select(`
            *,
            clinic_procedures (*),
            profiles!procedure_bookings_patient_id_fkey (*),
            procedure_sessions (*),
            procedure_reminders (*)
          `)
          .eq('id', bookingId)
          .single();

        if (error) throw error;
        return data;
      },
      enabled: !!bookingId,
    });
  };

  // Create booking with sessions and reminders
  const createBookingMutation = useMutation({
    mutationFn: async (booking: {
      patient_id: string;
      procedure_id: string;
      branch_id?: string;
      start_date: string;
      start_time?: string;
      total_sessions: number;
      session_frequency: 'daily' | 'every_2_days' | 'weekly' | 'biweekly' | 'custom';
      custom_interval_days?: number;
      notes?: string;
      reminders?: {
        pre_procedure: boolean;
        daily_care: boolean;
        daily_care_days?: number;
        session_reminder: boolean;
      };
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Not authenticated');

      // Calculate end date based on sessions
      let endDate = new Date(`${booking.start_date}T00:00:00Z`);
      // Validate clinic wall time before creating any records.
      const initialSession = istWallTimeToUtc(booking.start_date, booking.start_time || '10:00');
      const intervalDays = 
        booking.session_frequency === 'daily' ? 1 :
        booking.session_frequency === 'every_2_days' ? 2 :
        booking.session_frequency === 'weekly' ? 7 :
        booking.session_frequency === 'biweekly' ? 14 :
        booking.custom_interval_days || 7;

      endDate = new Date(endDate.getTime() + intervalDays * (booking.total_sessions - 1) * 86_400_000);

      // Check if current user is a valid doctor; otherwise resolve clinic's practitioner
      let targetDoctorId: string | null = (booking as any).doctor_id || null;
      if (!targetDoctorId) {
        const { data: dp } = await supabase
          .from('doctor_profiles')
          .select('user_id')
          .eq('user_id', userData.user.id)
          .maybeSingle();
        if (dp?.user_id) {
          targetDoctorId = dp.user_id;
        } else {
          // If staff is booking, find the clinic's default/first active doctor
          const clinicId = await resolveClinicId(userData.user.id);
          if (clinicId) {
            const { data: clinicDoc } = await supabase
              .from('doctor_profiles')
              .select('user_id')
              .eq('clinic_id', clinicId)
              .limit(1)
              .maybeSingle();
            targetDoctorId = clinicDoc?.user_id || null;
          }
        }
      }

      // Create booking
      const { data: newBooking, error: bookingError } = await supabase
        .from('procedure_bookings')
        .insert({
          doctor_id: targetDoctorId || userData.user.id,
          patient_id: booking.patient_id,
          procedure_id: booking.procedure_id,
          branch_id: booking.branch_id || null,
          start_date: booking.start_date,
          end_date: endDate.toISOString().split('T')[0],
          total_sessions: booking.total_sessions,
          notes: booking.notes || null,
          booking_status: 'scheduled'
        })
        .select()
        .single();

      if (bookingError) throw bookingError;

      // Create sessions with time
      const sessions = [];
      let sessionDate = initialSession;

      for (let i = 1; i <= booking.total_sessions; i++) {
        sessions.push({
          booking_id: newBooking.id,
          session_number: i,
          scheduled_date: sessionDate.toISOString(),
          status: 'scheduled'
        });

        sessionDate = new Date(sessionDate.getTime() + intervalDays * 86_400_000);
      }

      const { error: sessionsError } = await supabase
        .from('procedure_sessions')
        .insert(sessions);

      if (sessionsError) throw sessionsError;

      // Fetch patient, procedure details and templates
      const { data: patientData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', booking.patient_id)
        .single();

      const { data: procedureData } = await supabase
        .from('clinic_procedures')
        .select('procedure_name, pre_procedure_reminder_template, post_procedure_reminder_template, daily_care_reminder_template, session_reminder_template, pre_procedure_instructions, post_procedure_instructions')
        .eq('id', booking.procedure_id)
        .single();

      const { data: doctorData } = await supabase
        .from('doctor_profiles')
        .select('clinic_name')
        .eq('user_id', userData.user.id)
        .single();

      const patientName = patientData?.full_name || 'Patient';
      const procedureName = procedureData?.procedure_name || 'procedure';
      const clinicName = doctorData?.clinic_name || 'Medikno Clinic';
      const preInstructions = procedureData?.pre_procedure_instructions || [];
      const postInstructions = procedureData?.post_procedure_instructions || [];

      // Create reminders with AI-generated content
      const reminders = [];

      if (booking.reminders?.pre_procedure) {
        const preProcedureTime = istReminderDay(booking.start_date, -1);
        let reminderContent = `Hi ${patientName}, reminder about your ${procedureName} procedure tomorrow.`;

        try {
          if (procedureData?.pre_procedure_reminder_template &&
              typeof procedureData.pre_procedure_reminder_template === 'object' &&
              !Array.isArray(procedureData.pre_procedure_reminder_template) &&
              'message' in procedureData.pre_procedure_reminder_template) {
            const { substituteVariables } = await import('@/types/reminderTemplates');
            const template = procedureData.pre_procedure_reminder_template as any;
            const substituted = substituteVariables(
              template,
              { patient_name: patientName, procedure_name: procedureName, clinic_name: clinicName }
            );
            reminderContent = substituted.message;
          }
        } catch (e) {
          console.warn('Pre-procedure reminder content generation failed, using fallback:', e);
        }

        reminders.push({
          booking_id: newBooking.id,
          patient_id: booking.patient_id,
          reminder_type: 'pre_procedure',
          reminder_content: reminderContent,
          scheduled_time: preProcedureTime.toISOString()
        });
      }

      if (booking.reminders?.daily_care && booking.reminders.daily_care_days) {
        for (let day = 1; day <= booking.reminders.daily_care_days; day++) {
          const reminderTime = istReminderDay(booking.start_date, day); // 9 AM IST
          let reminderContent = `Hi ${patientName}, Day ${day} care reminder for ${procedureName}.`;

          try {
            if (procedureData?.daily_care_reminder_template &&
                typeof procedureData.daily_care_reminder_template === 'object' &&
                !Array.isArray(procedureData.daily_care_reminder_template) &&
                'message' in procedureData.daily_care_reminder_template) {
              const { substituteVariables } = await import('@/types/reminderTemplates');
              const template = procedureData.daily_care_reminder_template as any;
              const substituted = substituteVariables(
                template,
                { patient_name: patientName, procedure_name: procedureName, clinic_name: clinicName, day_number: day }
              );
              reminderContent = substituted.message;
            }
          } catch (e) {
            console.warn('Daily-care reminder content generation failed, using fallback:', e);
          }

          reminders.push({
            booking_id: newBooking.id,
            patient_id: booking.patient_id,
            reminder_type: 'daily_care',
            reminder_content: reminderContent,
            scheduled_time: reminderTime.toISOString(),
            is_recurring: false
          });
        }
      }

      if (booking.reminders?.session_reminder) {
        for (const session of sessions) {
          const reminderTime = new Date(Date.parse(session.scheduled_date) - 3_600_000); // 1 hour before session
          let reminderContent = `Hi ${patientName}, reminder for Session ${session.session_number} of ${procedureName}.`;

          try {
            if (procedureData?.session_reminder_template &&
                typeof procedureData.session_reminder_template === 'object' &&
                !Array.isArray(procedureData.session_reminder_template) &&
                'message' in procedureData.session_reminder_template) {
              const { substituteVariables } = await import('@/types/reminderTemplates');
              const template = procedureData.session_reminder_template as any;
              const substituted = substituteVariables(
                template,
                {
                  patient_name: patientName,
                  procedure_name: procedureName,
                  clinic_name: clinicName,
                  session_number: session.session_number,
                  procedure_date: formatReminderIST(session.scheduled_date)
                }
              );
              reminderContent = substituted.message;
            }
          } catch (e) {
            console.warn('Session reminder content generation failed, using fallback:', e);
          }

          reminders.push({
            booking_id: newBooking.id,
            patient_id: booking.patient_id,
            reminder_type: 'session_reminder',
            reminder_content: reminderContent,
            scheduled_time: reminderTime.toISOString()
          });
        }
      }

      if (reminders.length > 0) {
        const { error: remindersError } = await supabase
          .from('procedure_reminders')
          .insert(reminders);

        if (remindersError) {
          console.error('Failed to create reminders:', remindersError);
        }
      }

      return newBooking;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-bookings'] });
      toast({
        title: 'Booking Created',
        description: 'Procedure booking created successfully with all sessions',
      });
    },
    onError: (error) => {
      toast({
        title: 'Booking Failed',
        description: error instanceof Error ? error.message : 'Failed to create booking',
        variant: 'destructive',
      });
    }
  });

  // Complete session mutation
  const completeSessionMutation = useMutation({
    mutationFn: async ({ sessionId, notes }: { sessionId: string; notes?: string }) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Not authenticated');

      // Update session
      const { data: session, error: sessionError } = await supabase
        .from('procedure_sessions')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          completed_by: userData.user.id,
          session_notes: notes || null
        })
        .eq('id', sessionId)
        .select('booking_id')
        .single();

      if (sessionError) throw sessionError;

      // Update booking completed_sessions count - fetch current count and update
      const { data: booking, error: fetchError } = await supabase
        .from('procedure_bookings')
        .select('completed_sessions, total_sessions')
        .eq('id', session.booking_id)
        .single();

      if (fetchError) throw fetchError;

      const newCount = (booking.completed_sessions || 0) + 1;
      const newStatus = newCount >= booking.total_sessions ? 'completed' : 'in_progress';

      const { error: updateError } = await supabase
        .from('procedure_bookings')
        .update({
          completed_sessions: newCount,
          booking_status: newStatus
        })
        .eq('id', session.booking_id);

      if (updateError) throw updateError;

      return session;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['procedure-booking-details'] });
      queryClient.invalidateQueries({ queryKey: ['procedure-sessions'] });
      toast({
        title: 'Session Completed',
        description: 'Session marked as completed successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to Complete Session',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  });

  // Reschedule session mutation
  const rescheduleSessionMutation = useMutation({
    mutationFn: async ({ sessionId, newDate }: { sessionId: string; newDate: string }) => {
      const { data, error } = await supabase
        .from('procedure_sessions')
        .update({
          scheduled_date: newDate,
          status: 'rescheduled'
        })
        .eq('id', sessionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['procedure-booking-details'] });
      toast({
        title: 'Session Rescheduled',
        description: 'Session date updated successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Reschedule Failed',
        description: error instanceof Error ? error.message : 'Failed to reschedule',
        variant: 'destructive',
      });
    }
  });

  return {
    useBookings,
    useBookingDetails,
    createBooking: createBookingMutation.mutate,
    createBookingAsync: createBookingMutation.mutateAsync,
    completeSession: completeSessionMutation.mutate,
    rescheduleSession: rescheduleSessionMutation.mutate,
    isCreatingBooking: createBookingMutation.isPending,
    isCompletingSession: completeSessionMutation.isPending,
    isRescheduling: rescheduleSessionMutation.isPending,
  };
};