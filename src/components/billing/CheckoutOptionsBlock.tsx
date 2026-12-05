/**
 * CheckoutOptionsBlock — extra options shown above the Collect button:
 * - Send invoice on Email / SMS (defaults from invoice settings)
 * - Free-text note attached to this checkout (per-invoice or per-payment)
 */
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Mail, MessageSquare, StickyNote } from 'lucide-react';

interface CheckoutOptionsBlockProps {
  sendEmail: boolean;
  sendSms: boolean;
  note: string;
  onSendEmailChange: (v: boolean) => void;
  onSendSmsChange: (v: boolean) => void;
  onNoteChange: (v: string) => void;
  patientHasEmail?: boolean;
  patientHasPhone?: boolean;
}

export const CheckoutOptionsBlock: React.FC<CheckoutOptionsBlockProps> = ({
  sendEmail, sendSms, note,
  onSendEmailChange, onSendSmsChange, onNoteChange,
  patientHasEmail = true, patientHasPhone = true,
}) => {
  return (
    <div className="space-y-3 border-t pt-3">
      <Label className="text-sm font-medium flex items-center gap-1.5">
        Send Invoice
      </Label>
      <div className="flex items-center gap-4">
        <label className={`flex items-center gap-2 cursor-pointer ${!patientHasEmail ? 'opacity-50' : ''}`}>
          <Checkbox
            checked={sendEmail}
            disabled={!patientHasEmail}
            onCheckedChange={(v) => onSendEmailChange(!!v)}
          />
          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs">Email</span>
        </label>
        <label className={`flex items-center gap-2 cursor-pointer ${!patientHasPhone ? 'opacity-50' : ''}`}>
          <Checkbox
            checked={sendSms}
            disabled={!patientHasPhone}
            onCheckedChange={(v) => onSendSmsChange(!!v)}
          />
          <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs">SMS</span>
        </label>
      </div>

      <div className="relative">
        <StickyNote className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Note for this invoice (optional)"
          className="pl-7 h-9 text-xs"
        />
      </div>
    </div>
  );
};
