import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, QrCode, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import QRCode from 'qrcode';
import { encryptQRData } from '@/lib/qr-encryption';
import { parseQrToken } from '@/lib/jsonValidation';

interface QRCodeGeneratorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deviceId: string;
  deviceCode: string;
  deviceName: string;
  pin: string;
}

export const QRCodeGenerator = ({
  open,
  onOpenChange,
  deviceId,
  deviceCode,
  deviceName,
  pin,
}: QRCodeGeneratorProps) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(300); // 5 minutes in seconds
  const [expiresAt, setExpiresAt] = useState<string>('');

  useEffect(() => {
    if (open) {
      generateQRCode();
    } else {
      // Reset state when dialog closes
      setQrDataUrl('');
      setTimeLeft(300);
    }
  }, [open]);

  useEffect(() => {
    if (!open || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          toast.error('QR code expired. Please generate a new one.');
          onOpenChange(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [open, timeLeft, onOpenChange]);

  const generateQRCode = async () => {
    setLoading(true);
    try {
      // Verify auth session first
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !session) {
        console.error('Auth session error:', sessionError);
        throw new Error('Please log in again to generate QR code');
      }

      console.log('Calling generate-qr-token with:', { deviceId, deviceCode, pinLength: pin.length });

      // Call edge function to generate token
      const { data, error } = await supabase.functions.invoke('generate-qr-token', {
        body: { deviceId, deviceCode, pin },
      });

      if (error) {
        console.error('QR generation edge function error:', error);
        throw new Error(error.message || 'Failed to generate QR token');
      }

      if (!data) {
        console.error('No data returned from generate-qr-token');
        throw new Error('No response from QR token service');
      }

      if (data.error) {
        console.error('QR token function returned error:', data.error);
        throw new Error(data.error);
      }

      if (!data.success) {
        console.error('QR token generation failed:', data);
        throw new Error('QR token generation failed');
      }

      const { token, expiresAt: expiry } = data as { token: string; expiresAt: string };
      if (!token || !expiry) {
        throw new Error('Invalid QR token payload received');
      }

      setExpiresAt(expiry);

      // Encrypt the token for QR code
      const payload = parseQrToken(token);
      const encryptedData = encryptQRData(payload);

      // Generate QR code
      const qrUrl = await QRCode.toDataURL(encryptedData, {
        width: 400,
        margin: 2,
        color: {
          dark: '#171717',
          light: '#FFFFFF',
        },
      });

      setQrDataUrl(qrUrl);
      toast.success('QR code generated successfully');
    } catch (error: any) {
      console.error('QR code generation failed:', error);
      const message = error?.message || 'Failed to generate QR code';
      
      if (message.includes('Rate limit')) {
        toast.error('Too many QR codes generated', {
          description: 'Maximum 3 QR codes per device per hour. Please wait.',
        });
      } else if (message.includes('not found') || message.includes('unauthorized')) {
        toast.error('Device verification failed', {
          description: 'Please check device permissions and try again.',
        });
      } else {
        toast.error('QR code generation failed', {
          description: message,
        });
      }
      
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            QR Code for {deviceName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : qrDataUrl ? (
            <>
              <div className="flex flex-col items-center gap-4 p-4 bg-muted rounded-lg">
                <img src={qrDataUrl} alt="QR Code" className="w-full max-w-[300px]" />
                <div className="text-center">
                  <p className="text-sm text-muted-foreground mb-1">
                    Scan this QR code with the kiosk device
                  </p>
                  <p className="text-lg font-semibold text-foreground">
                    Expires in: {formatTime(timeLeft)}
                  </p>
                </div>
              </div>

              <div className="text-xs text-muted-foreground space-y-1">
                <p>• This QR code is valid for 5 minutes</p>
                <p>• It can only be used once</p>
                <p>• Maximum 3 QR codes per device per hour</p>
              </div>
            </>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4 mr-2" />
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
