import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Bell, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { SchedulerAppointment } from './types';

interface SendAlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
}

type Channel = 'sms' | 'whatsapp' | 'email';

export const SendAlertDialog: React.FC<SendAlertDialogProps> = ({ open, onOpenChange, appointment }) => {
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  React.useEffect(() => {
    if (appointment && open) {
      const time = appointment.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessage(
        `Hi ${appointment.patientName}, this is a reminder for your appointment "${appointment.serviceName}" at ${time}. See you soon!`
      );
    }
  }, [appointment, open]);

  const handleSend = async () => {
    if (!appointment) return;
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-appointment-reminder', {
        body: {
          appointmentId: appointment.id,
          channel,
          message,
          manual: true,
        },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Alert was not sent');
      toast.success(`Alert sent via ${channel}`);
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || 'Failed to send alert');
    } finally {
      setSending(false);
    }
  };

  if (!appointment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="w-4 h-4" />
            Send Alert to {appointment.patientName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="mb-2 block">Channel</Label>
            <RadioGroup value={channel} onValueChange={(v) => setChannel(v as Channel)} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem id="ch-wa" value="whatsapp" />
                <Label htmlFor="ch-wa" className="font-normal">WhatsApp</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="ch-sms" value="sms" disabled />
                <Label htmlFor="ch-sms" className="font-normal">SMS</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="ch-email" value="email" disabled />
                <Label htmlFor="ch-email" className="font-normal">Email</Label>
              </div>
            </RadioGroup>
          </div>

          <div>
            <Label htmlFor="alert-msg" className="mb-2 block">Message</Label>
            <Textarea
              id="alert-msg"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={sending || !message.trim()}>
            <Send className="w-4 h-4 mr-1" />
            {sending ? 'Sending…' : 'Send Alert'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
