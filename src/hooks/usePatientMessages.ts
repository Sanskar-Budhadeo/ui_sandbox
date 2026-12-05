import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export interface PatientMessage {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string | null;
  sender_type: 'patient' | 'clinic' | 'doctor';
  sender_id: string;
  message_content: string;
  attachments: any[];
  read_at: string | null;
  created_at: string;
  sender_name?: string;
  clinic_name?: string;
}

export const usePatientMessages = (clinicId?: string) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<PatientMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (user?.id) {
      fetchMessages();
      subscribeToMessages();
    }
  }, [user?.id, clinicId]);

  const fetchMessages = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      let query = supabase
        .from('patient_messages')
        .select(`
          *,
          sender:profiles!patient_messages_sender_id_fkey(full_name),
          clinic:clinics!patient_messages_clinic_id_fkey(clinic_name)
        `)
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false });

      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }

      const { data, error } = await query;

      if (error) throw error;

      const formattedMessages = (data || []).map((m: any) => ({
        ...m,
        sender_name: m.sender?.full_name || 'Unknown',
        clinic_name: m.clinic?.clinic_name || 'Unknown Clinic',
      }));

      setMessages(formattedMessages);
      setUnreadCount(formattedMessages.filter((m: PatientMessage) => !m.read_at).length);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const subscribeToMessages = () => {
    const channel = supabase
      .channel('patient_messages_changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'patient_messages',
          filter: `patient_id=eq.${user?.id}`,
        },
        (payload) => {
          fetchMessages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const sendMessage = async (clinicId: string, doctorId: string | null, content: string, attachments: any[] = []) => {
    if (!user?.id) return { success: false, error: 'Not authenticated' };

    try {
      const { error } = await supabase.from('patient_messages').insert({
        clinic_id: clinicId,
        patient_id: user.id,
        doctor_id: doctorId,
        sender_type: 'patient',
        sender_id: user.id,
        message_content: content,
        attachments,
      });

      if (error) throw error;

      toast({ title: 'Message sent' });
      await fetchMessages();
      return { success: true };
    } catch (error: any) {
      console.error('Error sending message:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const markAsRead = async (messageId: string) => {
    try {
      const { error } = await supabase
        .from('patient_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('id', messageId)
        .eq('patient_id', user?.id);

      if (error) throw error;
      await fetchMessages();
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    if (!user?.id) return;

    try {
      const { error } = await supabase
        .from('patient_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('patient_id', user.id)
        .is('read_at', null);

      if (error) throw error;
      await fetchMessages();
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  return {
    messages,
    loading,
    unreadCount,
    sendMessage,
    markAsRead,
    markAllAsRead,
    refetch: fetchMessages,
  };
};

// Doctor-side hook for viewing patient messages
export const useDoctorPatientMessages = (patientId?: string) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<PatientMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id && patientId) {
      fetchMessages();
    }
  }, [user?.id, patientId]);

  const fetchMessages = async () => {
    if (!user?.id || !patientId) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('patient_messages')
        .select(`
          *,
          sender:profiles!patient_messages_sender_id_fkey(full_name)
        `)
        .eq('patient_id', patientId)
        .eq('doctor_id', user.id)
        .order('created_at', { ascending: true });

      if (error) throw error;

      const formattedMessages = (data || []).map((m: any) => ({
        ...m,
        sender_name: m.sender?.full_name || 'Unknown',
      }));

      setMessages(formattedMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (clinicId: string, content: string, attachments: any[] = []) => {
    if (!user?.id || !patientId) return { success: false, error: 'Missing data' };

    try {
      const { error } = await supabase.from('patient_messages').insert({
        clinic_id: clinicId,
        patient_id: patientId,
        doctor_id: user.id,
        sender_type: 'doctor',
        sender_id: user.id,
        message_content: content,
        attachments,
      });

      if (error) throw error;

      toast({ title: 'Message sent' });
      await fetchMessages();
      return { success: true };
    } catch (error: any) {
      console.error('Error sending message:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  return {
    messages,
    loading,
    sendMessage,
    refetch: fetchMessages,
  };
};
