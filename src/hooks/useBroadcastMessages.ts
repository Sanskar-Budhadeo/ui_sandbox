import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export interface BroadcastMessage {
  id: string;
  clinic_id: string;
  template_id: string | null;
  campaign_name: string;
  channel: 'sms' | 'whatsapp' | 'email' | 'in_app';
  message_content: string;
  subject: string | null;
  recipient_filter: Record<string, any>;
  scheduled_at: string | null;
  sent_at: string | null;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed';
  total_recipients: number;
  delivered_count: number;
  failed_count: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export const useBroadcastMessages = (clinicId: string) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [broadcasts, setBroadcasts] = useState<BroadcastMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) {
      fetchBroadcasts();
    }
  }, [clinicId]);

  const fetchBroadcasts = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('broadcast_messages')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setBroadcasts((data || []) as BroadcastMessage[]);
    } catch (error) {
      console.error('Error fetching broadcasts:', error);
    } finally {
      setLoading(false);
    }
  };

  const createBroadcast = async (broadcast: Omit<BroadcastMessage, 'id' | 'created_at' | 'updated_at' | 'sent_at' | 'delivered_count' | 'failed_count'>) => {
    try {
      const { data, error } = await supabase
        .from('broadcast_messages')
        .insert({
          ...broadcast,
          created_by: user?.id,
        })
        .select()
        .single();

      if (error) throw error;

      toast({ title: 'Campaign created' });
      await fetchBroadcasts();
      return { success: true, data };
    } catch (error: any) {
      console.error('Error creating broadcast:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const updateBroadcast = async (id: string, updates: Partial<BroadcastMessage>) => {
    try {
      const { error } = await supabase
        .from('broadcast_messages')
        .update(updates)
        .eq('id', id);

      if (error) throw error;

      toast({ title: 'Campaign updated' });
      await fetchBroadcasts();
      return { success: true };
    } catch (error: any) {
      console.error('Error updating broadcast:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const deleteBroadcast = async (id: string) => {
    try {
      const { error } = await supabase
        .from('broadcast_messages')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({ title: 'Campaign deleted' });
      await fetchBroadcasts();
      return { success: true };
    } catch (error: any) {
      console.error('Error deleting broadcast:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return { success: false, error: error.message };
    }
  };

  const scheduleBroadcast = async (id: string, scheduledAt: Date) => {
    return updateBroadcast(id, {
      scheduled_at: scheduledAt.toISOString(),
      status: 'scheduled',
    });
  };

  const sendBroadcast = async (id: string) => {
    // This would integrate with SMS/WhatsApp edge functions
    return updateBroadcast(id, {
      status: 'sending',
      sent_at: new Date().toISOString(),
    });
  };

  return {
    broadcasts,
    loading,
    createBroadcast,
    updateBroadcast,
    deleteBroadcast,
    scheduleBroadcast,
    sendBroadcast,
    refetch: fetchBroadcasts,
  };
};
