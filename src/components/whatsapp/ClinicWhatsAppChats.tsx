import { useQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';

/** WhatsApp chat screen; shown only when the clinic has connected its own Green API number. */
export function ClinicWhatsAppChats({ clinicId }: { clinicId: string }) {
  const { data: own, isLoading } = useQuery({
    queryKey: ['clinic-own-whatsapp', clinicId],
    queryFn: async () => {
      const { data } = await supabase.from('whatsapp_configurations')
        .select('connected_phone,instance_id').eq('clinic_id', clinicId).eq('is_active', true).eq('use_platform_default', false).maybeSingle();
      return data && data.instance_id ? data : null;
    },
  });
  if (isLoading) return <p className="text-sm text-muted-foreground">Checking WhatsApp connection…</p>;
  if (!own) return (
    <Card className="rounded-2xl"><CardContent className="py-10 text-center space-y-2">
      <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground" />
      <p className="font-medium">Connect your clinic’s own WhatsApp number to see patient chats</p>
      <p className="text-sm text-muted-foreground">Add your Green API instance in the WhatsApp tab (not the shared Medikno number). Chats appear here once connected.</p>
    </CardContent></Card>
  );
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>WhatsApp chats</CardTitle>
        <CardDescription>Incoming patient messages on {own.connected_phone ? `+${own.connected_phone}` : 'your clinic number'}. Replying pauses the bot for that chat.</CardDescription>
      </CardHeader>
      <CardContent><ClinicBotInbox clinicId={clinicId} /></CardContent>
    </Card>
  );
}
