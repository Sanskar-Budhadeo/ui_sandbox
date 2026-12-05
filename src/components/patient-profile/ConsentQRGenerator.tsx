import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Copy, MessageCircle, Printer, MessageSquare, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';

interface ConsentQRGeneratorProps {
  open: boolean;
  onClose: () => void;
  patientId: string;
  templateId: string;
  bookingId: string;
  templateName: string;
  patientPhone?: string | null;
}

export const ConsentQRGenerator: React.FC<ConsentQRGeneratorProps> = ({
  open, onClose, patientId, templateId, bookingId, templateName, patientPhone,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const consentUrl = `${window.location.origin}/consent-sign/${patientId}/${templateId}/${bookingId}`;

  const effectivePhone = patientPhone || phoneInput;

  useEffect(() => {
    if (open) {
      QRCode.toDataURL(consentUrl, { width: 300, margin: 2 })
        .then(setQrDataUrl)
        .catch(() => toast.error('Failed to generate QR code'));
      setPhoneInput('');
    }
  }, [open, consentUrl]);

  const copyLink = () => {
    navigator.clipboard.writeText(consentUrl);
    toast.success('Link copied to clipboard');
  };

  const getCleanPhone = () => effectivePhone?.replace(/\D/g, '') || '';

  const sendWhatsApp = async () => {
    const phone = getCleanPhone();
    if (!phone) {
      toast.error('Please enter a phone number');
      return;
    }
    // Send through the clinic's WhatsApp number; fall back to opening WhatsApp manually.
    const { data } = await supabase.functions.invoke('send-consent-whatsapp', {
      body: { phone, link: consentUrl, template_name: templateName, appointment_id: bookingId },
    }).catch(() => ({ data: null }));
    if (data?.success) {
      toast.success('Consent link sent on WhatsApp');
      return;
    }
    const message = encodeURIComponent(`Please sign the consent form "${templateName}" using this link: ${consentUrl}`);
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
  };

  const sendSMS = () => {
    const phone = getCleanPhone();
    if (!phone) {
      toast.error('Please enter a phone number');
      return;
    }
    const message = encodeURIComponent(`Sign consent form "${templateName}": ${consentUrl}`);
    window.open(`sms:${phone}?body=${message}`, '_blank');
  };

  const printQR = () => {
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(`<html><body style="display:flex;flex-direction:column;align-items:center;padding:40px;font-family:sans-serif">
        <h2>Consent Form: ${templateName}</h2>
        <img src="${qrDataUrl}" style="width:300px;height:300px" />
        <p style="margin-top:16px;color:#666">Scan to sign the consent form</p>
      </body></html>`);
      w.print();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">Send Consent Form</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4">
          <p className="text-sm text-muted-foreground text-center">{templateName}</p>
          {qrDataUrl && <img src={qrDataUrl} alt="Consent QR Code" className="w-56 h-56 rounded-lg border" />}
          
          <div className="flex items-center gap-2 w-full">
            <Input value={consentUrl} readOnly className="text-xs" />
            <Button aria-label="Copy" size="icon" variant="outline" onClick={copyLink}><Copy className="h-4 w-4" /></Button>
          </div>

          {/* Phone input if no patient phone */}
          {!patientPhone && (
            <div className="w-full space-y-1.5">
              <Label className="text-xs text-muted-foreground flex items-center gap-1">
                <Phone className="h-3 w-3" /> Patient phone number
              </Label>
              <Input
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98765 43210"
                className="text-sm"
              />
            </div>
          )}

          <div className="flex gap-2 w-full">
            <Button
              className="flex-1 bg-green-600 hover:bg-green-700 text-white"
              onClick={sendWhatsApp}
              disabled={!effectivePhone}
            >
              <MessageCircle className="h-4 w-4 mr-1" />WhatsApp
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={sendSMS}
              disabled={!effectivePhone}
            >
              <MessageSquare className="h-4 w-4 mr-1" />SMS
            </Button>
            <Button aria-label="Print" variant="outline" size="icon" onClick={printQR}>
              <Printer className="h-4 w-4" />
            </Button>
          </div>

          {!effectivePhone && (
            <p className="text-xs text-muted-foreground text-center">
              Enter a phone number to send via WhatsApp or SMS
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
