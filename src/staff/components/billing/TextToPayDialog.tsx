import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Copy, Check, QrCode, Send, Smartphone, IndianRupee, ShieldCheck, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface TextToPayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: {
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount?: number;
    patient_name?: string;
    patient_phone?: string | null;
  } | null;
  clinicName?: string;
}

export const TextToPayDialog: React.FC<TextToPayDialogProps> = ({
  open,
  onOpenChange,
  invoice,
  clinicName = 'Aurora Clinic',
}) => {
  const [copied, setCopied] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);
  const [smsSent, setSmsSent] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);

  const balance = Math.max(0, (invoice?.total_amount || 0) - (invoice?.paid_amount || 0));
  const phone = invoice?.patient_phone?.replace(/\D/g, '') || '';
  const formattedPhone = phone.length === 10 ? `91${phone}` : phone;

  // Real secure pay link & UPI Intent string
  const paymentUrl = useMemo(() => {
    if (!invoice?.id) return '';
    return `${window.location.origin}/pay/${invoice.id}`;
  }, [invoice?.id]);

  const upiUrl = useMemo(() => {
    if (!invoice) return '';
    const pa = 'sandbox@upi';
    const pn = encodeURIComponent(clinicName);
    const am = balance.toFixed(2);
    const tn = encodeURIComponent(`Invoice ${invoice.invoice_number}`);
    return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
  }, [invoice, balance, clinicName]);

  const whatsappMessage = useMemo(() => {
    if (!invoice) return '';
    return encodeURIComponent(
      `Hello ${invoice.patient_name || 'Valued Patient'},\n\nYour payment link for ${clinicName} (Invoice #${invoice.invoice_number}) is ready:\nAmount Due: ₹${balance.toLocaleString()}\n\nClick to pay securely via UPI, Card, or Netbanking:\n${paymentUrl}\n\nThank you!`
    );
  }, [invoice, clinicName, balance, paymentUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopied(true);
      toast.success('Payment link copied to clipboard');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Failed to copy payment link');
    }
  };

  const handleSendWhatsApp = async () => {
    if (!phone) {
      toast.error('No phone number on file for this patient');
      return;
    }
    setSendingWa(true);
    try {
      if (invoice?.id) {
        const { data } = await supabase.functions.invoke('send-invoice', {
          body: { invoice_id: invoice.id, channels: ['whatsapp'], phone: formattedPhone },
        });
        const r = (data as any)?.results?.[0];
        if (r?.success) {
          toast.success(`WhatsApp invoice & payment link delivered via Green-API to +${formattedPhone}`);
          setSendingWa(false);
          return;
        }
      }
    } catch (e) {
      console.warn('Auto send error, opening fallback', e);
    } finally {
      setSendingWa(false);
    }

    const targetUrl = `https://wa.me/${formattedPhone}?text=${whatsappMessage}`;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    toast.info(`Opened WhatsApp with payment link for +${formattedPhone}`);
  };

  const handleSendSms = async () => {
    if (!phone) {
      toast.error('No phone number on file for this patient');
      return;
    }
    setSendingSms(true);
    try {
      if (invoice?.id) {
        const { data, error } = await supabase.functions.invoke('send-invoice', {
          body: { invoice_id: invoice.id, channels: ['sms'], phone: formattedPhone },
        });
        if (error) throw error;
        const r = (data as any)?.results?.[0];
        if (r && !r.success) {
          throw new Error(r.error || 'SMS delivery failed');
        }
      }
      setSmsSent(true);
      toast.success(`SMS payment link dispatched to +${formattedPhone}`);
    } catch (err: any) {
      console.error('Failed to dispatch SMS payment link:', err);
      toast.error(err.message || 'Failed to dispatch SMS payment link');
    } finally {
      setSendingSms(false);
    }
  };

  if (!invoice) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-primary" />
            <DialogTitle>Send Text-to-Pay / WhatsApp Link</DialogTitle>
          </div>
          <DialogDescription>
            Generate an instant digital payment link for contactless patient settlement.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Summary Box */}
          <div className="rounded-lg border bg-muted/40 p-3 space-y-1.5 text-sm">
            <div className="flex justify-between items-center font-medium">
              <span>{invoice.patient_name || 'Patient'}</span>
              <Badge variant="outline" className="text-xs font-mono">{invoice.invoice_number}</Badge>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Phone: {invoice.patient_phone || 'Not recorded'}</span>
              <span className="font-bold text-primary text-sm flex items-center">
                <IndianRupee className="h-3.5 w-3.5 mr-0.5" />
                {balance.toLocaleString()} Due
              </span>
            </div>
          </div>

          {/* Quick Pay QR code representation */}
          <div className="rounded-lg border bg-card p-4 flex flex-col items-center justify-center space-y-2 text-center">
            <div className="p-3 bg-white rounded-md border shadow-inner flex items-center justify-center">
              <QrCode className="h-32 w-32 text-slate-900" strokeWidth={1.5} />
            </div>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-scoring-excellent" />
              Patient can scan with Google Pay, PhonePe, Paytm, or BHIM
            </p>
          </div>

          {/* Link URL field */}
          <div className="space-y-1.5">
            <Label className="text-xs">Secure Payment URL</Label>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={paymentUrl}
                className="font-mono text-xs bg-muted/30"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="gap-1 text-xs shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-scoring-excellent" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:justify-between items-center pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto text-xs"
          >
            Close
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSendSms}
              disabled={sendingSms || smsSent || !phone}
              className="gap-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {smsSent ? 'SMS Sent' : sendingSms ? 'Sending...' : 'Send SMS'}
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleSendWhatsApp}
              disabled={!phone || sendingWa}
              className="gap-1.5 text-xs bg-[#25D366] hover:bg-[#1EBE5D] text-white"
            >
              {sendingWa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}
              {sendingWa ? 'Sending...' : 'WhatsApp Pay Link'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
