import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface ChannelStatus {
  channel: string;
  provider: string;
  status: 'connected' | 'not_configured' | 'error';
  details?: string;
  phone?: string;
}

export const useCommunicationStatus = (clinicId: string | null) => {
  const { data: whatsappStatus, isLoading: waLoading } = useQuery({
    queryKey: ['whatsapp-status', clinicId],
    queryFn: async (): Promise<ChannelStatus> => {
      if (!clinicId) return { channel: 'whatsapp', provider: 'Green API', status: 'not_configured' };
      const { data } = await supabase
        .from('whatsapp_configurations')
        .select('instance_id, is_active, connected_phone')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .maybeSingle();
      if (data?.instance_id) {
        return {
          channel: 'whatsapp',
          provider: 'Green API',
          status: 'connected',
          phone: data.connected_phone || undefined,
          details: `Instance: ${data.instance_id.slice(0, 8)}...`,
        };
      }
      return { channel: 'whatsapp', provider: 'Green API', status: 'not_configured' };
    },
    enabled: !!clinicId,
  });

  const { data: smsStatus, isLoading: smsLoading } = useQuery({
    queryKey: ['sms-status', clinicId],
    queryFn: async (): Promise<ChannelStatus> => {
      if (!clinicId) return { channel: 'sms', provider: 'Twilio', status: 'not_configured' };
      const { data } = await supabase
        .from('sms_configurations')
        .select('provider, is_active, twilio_phone_number')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .maybeSingle();
      if (data) {
        return {
          channel: 'sms',
          provider: data.provider === 'msg91' ? 'MSG91' : 'Twilio',
          status: 'connected',
          phone: data.twilio_phone_number || undefined,
        };
      }
      return { channel: 'sms', provider: 'Twilio/MSG91', status: 'not_configured' };
    },
    enabled: !!clinicId,
  });

  const voiceStatus: ChannelStatus = {
    channel: 'voice',
    provider: 'Twilio',
    status: 'not_configured',
  };

  return {
    channels: [whatsappStatus, smsStatus, voiceStatus].filter(Boolean) as ChannelStatus[],
    loading: waLoading || smsLoading,
  };
};
