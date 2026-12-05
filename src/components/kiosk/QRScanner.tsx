import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Camera, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import QrScanner from 'react-qr-scanner';
import { decryptQRData, isTokenExpired } from '@/lib/qr-encryption';
import { supabase } from '@/integrations/supabase/client';

interface QRScannerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScanSuccess: (deviceCode: string, pin: string) => void;
}

export const QRScanner = ({ open, onOpenChange, onScanSuccess }: QRScannerProps) => {
  const [scanning, setScanning] = useState(false);
  const [validating, setValidating] = useState(false);

  const handleScan = async (data: any) => {
    if (!data || validating) return;

    setValidating(true);
    try {
      const encryptedData = data.text || data;

      // Decrypt QR data
      const payload = decryptQRData(encryptedData);

      if (!payload) {
        toast.error('Invalid QR code format');
        setValidating(false);
        return;
      }

      // Check if token expired
      if (isTokenExpired(payload.expiresAt)) {
        toast.error('QR code has expired');
        setValidating(false);
        onOpenChange(false);
        return;
      }

      // Validate token with backend
      const { data: validation, error } = await supabase.functions.invoke('validate-qr-token', {
        body: { tokenPayload: JSON.stringify(payload) },
      });

      if (error || !validation.valid) {
        toast.error('QR code is invalid or already used');
        setValidating(false);
        onOpenChange(false);
        return;
      }

      // Success - pass credentials back
      toast.success('QR code scanned successfully!');
      onScanSuccess(payload.deviceCode, payload.pin);
      onOpenChange(false);
    } catch (error: any) {
      console.error('QR scan error:', error);
      toast.error('Failed to process QR code');
    } finally {
      setValidating(false);
    }
  };

  const handleError = (error: any) => {
    console.error('QR scanner error:', error);
    if (error.name === 'NotAllowedError') {
      toast.error('Camera permission denied. Please enable camera access.');
    } else if (error.name === 'NotFoundError') {
      toast.error('No camera found on this device.');
    } else {
      toast.error('Camera error. Please try again.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Scan QR Code
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {validating ? (
            <div className="flex flex-col items-center justify-center p-8 gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Validating QR code...</p>
            </div>
          ) : (
            <>
              <div className="relative aspect-square bg-black rounded-lg overflow-hidden">
                <QrScanner
                  delay={300}
                  onError={handleError}
                  onScan={handleScan}
                  style={{ width: '100%', height: '100%' }}
                  constraints={{
                    video: { facingMode: 'environment' },
                  }}
                />
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute inset-8 border-2 border-primary rounded-lg opacity-50" />
                </div>
              </div>

              <div className="text-center text-sm text-muted-foreground space-y-1">
                <p>Position the QR code within the frame</p>
                <p className="text-xs">Make sure the QR code is well-lit and clearly visible</p>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={validating}>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
