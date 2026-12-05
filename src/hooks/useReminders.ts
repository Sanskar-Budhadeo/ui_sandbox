import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface ProcedureReminder {
  id: string;
  booking_id: string;
  patient_id: string;
  reminder_type: 'pre_procedure' | 'post_procedure' | 'daily_care' | 'session_reminder';
  reminder_content: string;
  delivery_method: 'whatsapp' | 'sms' | 'email';
  delivery_status: 'pending' | 'sent' | 'delivered' | 'failed';
  scheduled_time: string;
  sent_at: string | null;
  is_recurring: boolean;
  recurrence_pattern: any;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useReminders = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);

  // Fetch reminders with filters
  const useRemindersList = (filters?: {
    patientId?: string;
    bookingId?: string;
    reminderType?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    enabled?: boolean;
  }) => {
    return useQuery({
      queryKey: ['procedure-reminders', filters],
      staleTime: 30000, // Consider data fresh for 30 seconds
      refetchOnWindowFocus: false,
      enabled: filters?.enabled !== false, // Only run when enabled
      queryFn: async () => {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error('Not authenticated');

        // First get booking IDs for the doctor
        const { data: bookings } = await supabase
          .from('procedure_bookings')
          .select('id')
          .eq('doctor_id', userData.user.id);

        const bookingIds = bookings?.map(b => b.id) || [];

        if (bookingIds.length === 0) {
          return [];
        }

        let query = supabase
          .from('procedure_reminders')
          .select(`
            *,
            procedure_bookings (
              clinic_procedures (procedure_name, procedure_category)
            ),
            profiles!procedure_reminders_patient_id_fkey (full_name, phone)
          `)
          .in('booking_id', bookingIds);

        if (filters?.patientId) {
          query = query.eq('patient_id', filters.patientId);
        }
        if (filters?.bookingId) {
          query = query.eq('booking_id', filters.bookingId);
        }
        if (filters?.reminderType) {
          query = query.eq('reminder_type', filters.reminderType);
        }
        if (filters?.status) {
          query = query.eq('delivery_status', filters.status);
        }
        if (filters?.dateFrom) {
          query = query.gte('scheduled_time', filters.dateFrom);
        }
        if (filters?.dateTo) {
          query = query.lte('scheduled_time', filters.dateTo);
        }

        const { data, error } = await query.order('scheduled_time', { ascending: true });

        if (error) throw error;
        return data;
      },
    });
  };

  // Generate reminder content with AI
  const generateReminderContent = async (params: {
    procedure_name: string;
    reminder_type: string;
    patient_name: string;
    day_number?: number;
    session_number?: number;
    next_session_date?: string;
  }) => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-reminder-content', {
        body: params
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Generation failed');

      toast({
        title: 'Reminder Generated',
        description: 'AI reminder content created successfully',
      });

      return data.content;
    } catch (error) {
      console.error('Error generating reminder:', error);
      toast({
        title: 'Generation Failed',
        description: error instanceof Error ? error.message : 'Failed to generate reminder',
        variant: 'destructive',
      });
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  // Create reminder mutation
  const createReminderMutation = useMutation({
    mutationFn: async (reminder: Partial<ProcedureReminder>) => {
      const reminderData = {
        booking_id: reminder.booking_id!,
        patient_id: reminder.patient_id!,
        reminder_type: reminder.reminder_type || 'daily_care',
        reminder_content: reminder.reminder_content || '',
        delivery_method: reminder.delivery_method || 'whatsapp',
        scheduled_time: reminder.scheduled_time || new Date().toISOString(),
        is_recurring: reminder.is_recurring || false,
        recurrence_pattern: reminder.recurrence_pattern || {}
      };

      const { data, error } = await supabase
        .from('procedure_reminders')
        .insert(reminderData)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      toast({
        title: 'Reminder Created',
        description: 'Reminder scheduled successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to Create Reminder',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  });

  // Send reminder mutation
  const sendReminderMutation = useMutation({
    mutationFn: async (reminderId: string) => {
      const { data, error } = await supabase.functions.invoke('send-whatsapp-reminder', {
        body: { reminder_id: reminderId }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Failed to send');
      
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      toast({
        title: 'Reminder Sent',
        description: 'WhatsApp message sent successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Send Failed',
        description: error instanceof Error ? error.message : 'Failed to send reminder',
        variant: 'destructive',
      });
    }
  });

  // Update reminder mutation
  const updateReminderMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ProcedureReminder> & { id: string }) => {
      const { data, error } = await supabase
        .from('procedure_reminders')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      toast({
        title: 'Reminder Updated',
        description: 'Reminder updated successfully',
      });
    },
    onError: (error) => {
      toast({
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update reminder',
        variant: 'destructive',
      });
    }
  });

  // Deactivate reminder mutation
  const deactivateReminderMutation = useMutation({
    mutationFn: async (reminderId: string) => {
      const { error } = await supabase
        .from('procedure_reminders')
        .update({ is_active: false })
        .eq('id', reminderId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      toast({
        title: 'Reminder Deactivated',
        description: 'Reminder has been deactivated',
      });
    },
    onError: (error) => {
      toast({
        title: 'Deactivation Failed',
        description: error instanceof Error ? error.message : 'Failed to deactivate',
        variant: 'destructive',
      });
    }
  });

  // Regenerate all reminder content mutation
  const regenerateReminderContentMutation = useMutation({
    mutationFn: async (bookingId?: string) => {
      const { data, error } = await supabase.functions.invoke('regenerate-reminder-content', {
        body: { booking_id: bookingId }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.message || 'Regeneration failed');
      
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      toast({
        title: 'Content Regenerated',
        description: `Successfully updated ${data.updated_count} reminders`,
      });
    },
    onError: (error) => {
      toast({
        title: 'Regeneration Failed',
        description: error instanceof Error ? error.message : 'Failed to regenerate content',
        variant: 'destructive',
      });
    }
  });

  return {
    useRemindersList,
    isGenerating,
    generateReminderContent,
    createReminder: createReminderMutation.mutate,
    sendReminder: sendReminderMutation.mutate,
    updateReminder: updateReminderMutation.mutate,
    deactivateReminder: deactivateReminderMutation.mutate,
    regenerateAllContent: regenerateReminderContentMutation.mutate,
    isCreating: createReminderMutation.isPending,
    isSending: sendReminderMutation.isPending,
    isUpdating: updateReminderMutation.isPending,
    isDeactivating: deactivateReminderMutation.isPending,
    isRegenerating: regenerateReminderContentMutation.isPending,
  };
};