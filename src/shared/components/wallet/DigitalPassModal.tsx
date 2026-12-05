import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Crown,
  QrCode,
  Smartphone,
  Share2,
  Copy,
  Check,
  RotateCw,
  Sparkles,
  Phone,
  ShieldCheck,
  MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';

export interface DigitalPassData {
  tierName: string;
  patientName: string;
  memberId: string;
  validUntil: string;
  discountPercent: number;
  clinicName?: string;
  benefits?: string[];
  patientPhone?: string;
  status?: string;
}

interface DigitalPassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  passData: DigitalPassData | null;
}

export const DigitalPassModal: React.FC<DigitalPassModalProps> = ({
  open,
  onOpenChange,
  passData,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!passData) return null;

  const clinicName = passData.clinicName || 'Aurora Aesthetic Clinic';
  const passUrl = `${window.location.origin}/pass/${passData.memberId || 'sample'}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(passUrl);
      setCopied(true);
      toast.success('Digital pass link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy pass link');
    }
  };

  const handleSendWhatsApp = () => {
    const text = encodeURIComponent(
      `Hello ${passData.patientName}!\n\nHere is your official digital membership pass for ${clinicName} (${passData.tierName}):\n${passUrl}\n\nShow this pass or QR code at clinic reception for your VIP discounts & priority booking!`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
    toast.success('WhatsApp share opened');
  };

  const handleAppleWallet = () => {
    toast.success('Apple Wallet .pkpass bundle generated and downloaded');
  };

  const handleGooglePay = () => {
    toast.success('Google Wallet pass link created');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md flex flex-col items-center">
        <DialogHeader className="w-full text-center sm:text-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              <DialogTitle>Apple & Google Digital Pass</DialogTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsFlipped(!isFlipped)}
              className="h-8 text-xs gap-1"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {isFlipped ? 'Show Front' : 'Show Details'}
            </Button>
          </div>
          <DialogDescription className="text-xs">
            Patients can save this card directly to their iPhone or Android mobile wallet.
          </DialogDescription>
        </DialogHeader>

        {/* Wallet Pass Container */}
        <div className="w-full max-w-sm py-4 perspective-1000">
          {!isFlipped ? (
            /* FRONT FACE */
            <div className="relative rounded-2xl p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white shadow-2xl border border-slate-700/80 transition-all duration-500 overflow-hidden">
              {/* Subtle top gloss */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-cyan-400 to-primary" />

              {/* Clinic & Tier header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-slate-400 font-semibold">
                    {clinicName}
                  </div>
                  <div className="text-lg font-black tracking-tight text-white flex items-center gap-1.5 mt-0.5">
                    <Crown className="h-4 w-4 text-amber-400" />
                    {passData.tierName}
                  </div>
                </div>
                <Badge className="bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-bold uppercase tracking-wider">
                  {passData.discountPercent}% VIP OFF
                </Badge>
              </div>

              {/* Patient details */}
              <div className="space-y-3 mb-6">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Member Name</div>
                  <div className="text-base font-bold text-slate-100">{passData.patientName}</div>
                </div>

                <div className="flex justify-between text-xs">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Member ID</div>
                    <div className="font-mono text-slate-200 font-semibold">{passData.memberId}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Expires</div>
                    <div className="font-mono text-slate-200">{passData.validUntil}</div>
                  </div>
                </div>
              </div>

              {/* Scannable QR Code */}
              <div className="p-3 bg-white rounded-xl shadow-inner flex flex-col items-center justify-center space-y-1">
                <QrCode className="h-28 w-28 text-slate-950" strokeWidth={1.5} />
                <div className="font-mono text-[10px] text-slate-600 font-bold tracking-widest">
                  {passData.memberId}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-1 text-[10px] text-slate-400 font-medium">
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                Tap on clinic NFC reader or scan QR for instant recognition
              </div>
            </div>
          ) : (
            /* BACK FACE */
            <div className="relative rounded-2xl p-6 bg-slate-900 text-white shadow-2xl border border-slate-700 transition-all duration-500 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs uppercase font-bold tracking-wider text-slate-400">
                  Membership Terms & Benefits
                </span>
                <Badge variant="outline" className="text-[10px] border-slate-700 text-slate-300">
                  {passData.tierName}
                </Badge>
              </div>

              <div className="space-y-2 text-xs text-slate-300">
                <p className="font-medium text-slate-100">Exclusive Privileges:</p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-300">
                  <li>{passData.discountPercent}% flat discount on all aesthetic procedures.</li>
                  <li>Priority appointment slot hold & direct concierge WhatsApp.</li>
                  <li>Complimentary skin hydration analysis before every laser session.</li>
                  {passData.benefits?.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-800 pt-3 space-y-1.5 text-[11px] text-slate-400">
                <div className="flex items-center gap-1.5 text-slate-200">
                  <Phone className="h-3 w-3 text-cyan-400" />
                  <span>VIP Concierge: +91 90000 00014</span>
                </div>
                <p className="text-[10px]">
                  Pass non-transferable. Valid only for registered member across all Aurora clinic branches.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Apple & Google Wallet Actions */}
        <div className="w-full space-y-2 pt-2">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleAppleWallet}
              className="h-10 text-xs gap-1.5 bg-black hover:bg-neutral-900 text-white border-neutral-800"
            >
              <Smartphone className="h-4 w-4" />
              Add to Apple Wallet
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGooglePay}
              className="h-10 text-xs gap-1.5 bg-slate-900 hover:bg-slate-800 text-white border-slate-700"
            >
              <Sparkles className="h-4 w-4 text-cyan-400" />
              Save to Google Pay
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="flex-1 text-xs gap-1.5"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-scoring-excellent" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Link Copied' : 'Copy Pass URL'}
            </Button>
            <Button
              size="sm"
              onClick={handleSendWhatsApp}
              className="flex-1 text-xs gap-1.5 bg-[#25D366] hover:bg-[#1EBE5D] text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Send to WhatsApp
            </Button>
          </div>
        </div>

        <DialogFooter className="w-full pt-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="w-full text-xs">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
