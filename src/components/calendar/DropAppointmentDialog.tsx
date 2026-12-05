import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface DropAppointmentDialogProps {
  open: boolean;
  patientName?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

const REASON_OPTIONS: { value: string; label: string }[] = [
  { value: 'patient_left',     label: 'Patient left without service' },
  { value: 'no_show_walkout',  label: 'No-show / walk-out' },
  { value: 'double_booking',   label: 'Double booking' },
  { value: 'staff_unavailable',label: 'Staff unavailable' },
  { value: 'medical_hold',     label: 'Medical hold / contraindication' },
  { value: 'other',            label: 'Other' },
];

export const DropAppointmentDialog: React.FC<DropAppointmentDialogProps> = ({
  open,
  patientName,
  onCancel,
  onConfirm,
}) => {
  const [reasonCode, setReasonCode] = useState<string>('patient_left');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const label = REASON_OPTIONS.find(r => r.value === reasonCode)?.label ?? reasonCode;
    const composed = note.trim() ? `${label} — ${note.trim()}` : label;
    setSubmitting(true);
    try {
      await onConfirm(composed);
      setNote('');
      setReasonCode('patient_left');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Drop appointment</DialogTitle>
          <DialogDescription>
            {patientName
              ? `Mark ${patientName}'s appointment as dropped.`
              : 'Mark this appointment as dropped.'}{' '}
            This is reversible by an admin via the appointment log.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="drop-reason">Reason</Label>
            <Select value={reasonCode} onValueChange={setReasonCode}>
              <SelectTrigger id="drop-reason">
                <SelectValue placeholder="Select reason" />
              </SelectTrigger>
              <SelectContent>
                {REASON_OPTIONS.map(o => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drop-note">Note (optional)</Label>
            <Textarea
              id="drop-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add any additional context"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Dropping…' : 'Drop appointment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DropAppointmentDialog;
