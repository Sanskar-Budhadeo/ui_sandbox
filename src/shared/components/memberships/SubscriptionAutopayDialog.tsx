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
import { Input } from '@/components/ui/input';
import {
  CreditCard,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Calendar,
  IndianRupee,
  ShieldCheck,
  PauseCircle,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

export interface SubscriberRecord {
  id: string;
  patientName: string;
  patientPhone: string;
  planName: string;
  amount: number;
  cadence: 'monthly' | 'quarterly' | 'annual';
  nextBillingDate: string;
  cardLast4: string;
  cardBrand: string;
  status: 'active' | 'past_due' | 'paused' | 'cancelled';
  autoRenew: boolean;
}

const INITIAL_SUBSCRIBERS: SubscriberRecord[] = [
  {
    id: 'sub-1',
    patientName: 'Ananya Sharma',
    patientPhone: '+91 90000 00011',
    planName: 'Monthly Skin Glow Club',
    amount: 3999,
    cadence: 'monthly',
    nextBillingDate: '01 Oct 2026',
    cardLast4: '4242',
    cardBrand: 'Visa',
    status: 'active',
    autoRenew: true,
  },
  {
    id: 'sub-2',
    patientName: 'Kunal Kapoor',
    patientPhone: '+91 90000 00012',
    planName: 'Quarterly Hair Restoration VIP',
    amount: 14999,
    cadence: 'quarterly',
    nextBillingDate: '15 Oct 2026',
    cardLast4: '8812',
    cardBrand: 'Mastercard',
    status: 'active',
    autoRenew: true,
  },
  {
    id: 'sub-3',
    patientName: 'Ritu Sen',
    patientPhone: '+91 90000 00013',
    planName: 'Annual Laser Maintenance',
    amount: 24999,
    cadence: 'annual',
    nextBillingDate: 'Tomorrow (Grace Period)',
    cardLast4: '1099',
    cardBrand: 'RuPay',
    status: 'past_due',
    autoRenew: true,
  },
];

interface SubscriptionAutopayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SubscriptionAutopayDialog: React.FC<SubscriptionAutopayDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>(INITIAL_SUBSCRIBERS);
  const [processingCycle, setProcessingCycle] = useState(false);

  const handleSimulateCycle = () => {
    setProcessingCycle(true);
    setTimeout(() => {
      setProcessingCycle(false);
      setSubscribers((prev) =>
        prev.map((s) => (s.status === 'past_due' ? { ...s, status: 'active' } : s))
      );
      toast.success('Autopay cycle completed: 3 subscribers processed successfully');
    }, 1200);
  };

  const togglePause = (subId: string) => {
    setSubscribers((prev) =>
      prev.map((s) => {
        if (s.id !== subId) return s;
        const nextStatus = s.status === 'paused' ? 'active' : 'paused';
        toast.info(`Subscription ${nextStatus === 'paused' ? 'paused' : 'resumed'} for ${s.patientName}`);
        return { ...s, status: nextStatus };
      })
    );
  };

  const handleSendPaymentUpdate = (sub: SubscriberRecord) => {
    toast.success(`Secure card update link sent via SMS/WhatsApp to ${sub.patientName}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Recurring Memberships & Autopay Subscriptions</DialogTitle>
                <DialogDescription className="text-xs">
                  Automated recurring card processing, renewal grace periods, and failed payment recovery.
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Quick Summary bar */}
        <div className="grid grid-cols-3 gap-3 py-2 border-y my-2 text-xs">
          <div className="rounded-lg bg-muted/40 p-2.5">
            <div className="text-muted-foreground">Active Autopay Plans</div>
            <div className="text-lg font-bold text-foreground mt-0.5">
              {subscribers.filter((s) => s.status === 'active').length} Members
            </div>
          </div>
          <div className="rounded-lg bg-muted/40 p-2.5">
            <div className="text-muted-foreground">Monthly Recurring (MRR)</div>
            <div className="text-lg font-bold text-primary mt-0.5">₹43,997</div>
          </div>
          <div className="rounded-lg bg-muted/40 p-2.5">
            <div className="text-muted-foreground">Grace Period / Retries</div>
            <div className="text-lg font-bold text-amber-600 mt-0.5">
              {subscribers.filter((s) => s.status === 'past_due').length} Pending
            </div>
          </div>
        </div>

        {/* Subscribers list */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1">
          {subscribers.map((sub) => (
            <div
              key={sub.id}
              className="rounded-xl border bg-card p-4 space-y-2 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground">{sub.patientName}</span>
                    <span className="text-xs text-muted-foreground">{sub.patientPhone}</span>
                    {sub.status === 'active' && (
                      <Badge className="bg-scoring-excellent text-white text-[10px] h-4">
                        Active Autopay
                      </Badge>
                    )}
                    {sub.status === 'past_due' && (
                      <Badge className="bg-amber-500 text-slate-950 text-[10px] h-4 font-bold animate-pulse">
                        Payment Retry
                      </Badge>
                    )}
                    {sub.status === 'paused' && (
                      <Badge variant="secondary" className="text-[10px] h-4">
                        Paused
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-primary font-semibold mt-0.5">
                    {sub.planName} · ₹{sub.amount.toLocaleString()} / {sub.cadence}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">
                    Next Auto-Debit
                  </div>
                  <div className="text-xs font-mono font-bold text-foreground">
                    {sub.nextBillingDate}
                  </div>
                </div>
              </div>

              {/* Card Token & Actions */}
              <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 font-mono text-foreground font-medium">
                    <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                    {sub.cardBrand} •••• {sub.cardLast4}
                  </span>
                  <span className="text-[11px] text-scoring-excellent flex items-center gap-0.5">
                    <ShieldCheck className="h-3 w-3" /> Tokenized
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleSendPaymentUpdate(sub)}
                  >
                    <Send className="h-3 w-3 mr-1" />
                    Card Link
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => togglePause(sub.id)}
                  >
                    {sub.status === 'paused' ? (
                      <PlayCircle className="h-3 w-3 mr-1 text-scoring-excellent" />
                    ) : (
                      <PauseCircle className="h-3 w-3 mr-1 text-amber-500" />
                    )}
                    {sub.status === 'paused' ? 'Resume' : 'Pause'}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="pt-3 border-t flex flex-col sm:flex-row justify-between items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSimulateCycle}
            disabled={processingCycle}
            className="text-xs gap-1.5 text-primary border-primary/30 hover:bg-primary/5 w-full sm:w-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${processingCycle ? 'animate-spin' : ''}`} />
            Run Overnight Autopay Batch
          </Button>

          <Button variant="default" size="sm" onClick={() => onOpenChange(false)} className="text-xs w-full sm:w-auto">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
