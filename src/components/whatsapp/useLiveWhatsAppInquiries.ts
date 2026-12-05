import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';

export type LiveInquiry = {
  id: string;
  phone: string;
  status: string;
  patient_name: string | null;
  last_message: string | null;
  last_inbound_at: string;
  treatment_key: string | null;
  stage: string | null;
  inquiry: string | null;
};

export function useLiveWhatsAppInquiries(clinicId: string, page: number) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery<{ inquiries: LiveInquiry[]; total: number }>({
    queryKey: ['live-whatsapp-inquiries', clinicId, page],
    enabled: Boolean(clinicId && session),
    queryFn: async () => {
      const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', {
        body: { action: 'inquiries', clinic_id: clinicId, page },
      });
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  useEffect(() => {
    if (!clinicId || !session) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ['live-whatsapp-inquiries', clinicId] });
      }, 300);
    };
    const channel = supabase.channel(`inquiry-badge-${clinicId}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'clinic_bot_inquiry_signals', filter: `clinic_id=eq.${clinicId}` }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'clinic_bot_inquiry_signals', filter: `clinic_id=eq.${clinicId}` }, refresh)
      .subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [clinicId, session?.user.id, queryClient]);
  return query;
}