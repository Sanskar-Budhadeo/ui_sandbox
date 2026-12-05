import { useContext } from 'react';
import { CalendarClinicContext } from './CalendarClinicContext';
import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Ban, AlertCircle } from 'lucide-react';
import { SchedulerAppointment } from './types';

interface VoidAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  onSuccess: () => void;
}

const VOID_REASONS = [
  { value: 'duplicate_charge', label: 'Duplicate Charge' },
  { value: 'incorrect_service', label: 'Incorrect Service' },
  { value: 'billing_error', label: 'Billing Error' },
  { value: 'guest_complaint', label: 'Guest Complaint' },
  { value: 'staff_error', label: 'Staff Error' },
  { value: 'system_error', label: 'System Error' },
  { value: 'other', label: 'Other' },
];

const REFUND_METHODS = [
  { value: 'original_payment', label: 'Original Payment Method' },
  { value: 'cash', label: 'Cash' },
  { value: 'store_credit', label: 'Store Credit/Gift Card' },
  { value: 'no_refund', label: 'No Refund' },
];

export const VoidAppointmentDialog: React.FC<VoidAppointmentDialogProps> = ({
  open,
  onOpenChange,
  appointment,
  onSuccess,
}) => {
  const calendarClinicId = useContext(CalendarClinicContext);
  const { clinic } = useClinic();
  const activeClinicId = calendarClinicId ?? clinic?.id;
  const [voidReason, setVoidReason] = useState<string>('');
  const [comments, setComments] = useState<string>('');
  const [issueRefund, setIssueRefund] = useState<boolean>(false);
  const [refundAmount, setRefundAmount] = useState<string>('');
  const [refundMethod, setRefundMethod] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleVoid = async () => {
    if (!appointment || !voidReason) {
      toast.error('Please select a void reason');
      return;
    }

    setLoading(true);
    try {
      if (!activeClinicId) throw new Error('Select a clinic');
      const { error } = await supabase.rpc('void_clinic_appointment', {
        p_clinic_id: activeClinicId, p_appointment_id: appointment.id,
        p_reason: VOID_REASONS.find(r => r.value === voidReason)?.label || voidReason,
        p_comments: comments || '', p_refund_amount: issueRefund && refundAmount ? Number(refundAmount) : 0,
        p_refund_method: issueRefund ? refundMethod : '',
      });
      if (error) throw error;
      toast.success('Appointment voided successfully');
      onOpenChange(false);
      onSuccess();
      
      // Reset form
      setVoidReason('');
      setComments('');
      setIssueRefund(false);
      setRefundAmount('');
      setRefundMethod('');
    } catch (error) {
      console.error('Error voiding appointment:', error);
      toast.error('Failed to void appointment');
    } finally {
      setLoading(false);
    }
  };

  if (!appointment) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <Ban className="h-5 w-5" />
            Void Appointment
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <p>
              Void the paid appointment for{' '}
              <span className="font-medium text-foreground">{appointment.patientName}</span>.
            </p>
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg mt-3">
              <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5" />
              <p className="text-sm text-amber-800">
                This will mark the appointment as voided. Any associated invoices should be handled separately.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4 py-4">
          {/* Void Reason */}
          <div className="space-y-2">
            <Label htmlFor="void-reason">Reason for Voiding *</Label>
            <Select value={voidReason} onValueChange={setVoidReason}>
              <SelectTrigger id="void-reason">
                <SelectValue placeholder="Select a reason..." />
              </SelectTrigger>
              <SelectContent>
                {VOID_REASONS.map((reason) => (
                  <SelectItem key={reason.value} value={reason.value}>
                    {reason.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Comments */}
          <div className="space-y-2">
            <Label htmlFor="void-comments">Comments</Label>
            <Textarea
              id="void-comments"
              placeholder="Additional details..."
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              rows={2}
            />
          </div>

          {/* Refund Option */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="issue-refund"
              checked={issueRefund}
              onCheckedChange={(checked) => setIssueRefund(checked as boolean)}
            />
            <Label htmlFor="issue-refund" className="cursor-pointer">
              Issue Refund
            </Label>
          </div>

          {issueRefund && (
            <>
              <div className="space-y-2">
                <Label htmlFor="refund-amount">Refund Amount (₹)</Label>
                <Input
                  id="refund-amount"
                  type="number"
                  min="0"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  placeholder="Enter refund amount"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="refund-method">Refund Method</Label>
                <Select value={refundMethod} onValueChange={setRefundMethod}>
                  <SelectTrigger id="refund-method">
                    <SelectValue placeholder="Select refund method..." />
                  </SelectTrigger>
                  <SelectContent>
                    {REFUND_METHODS.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleVoid}
            disabled={!voidReason || loading || (issueRefund && (!refundAmount || !refundMethod))}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {loading ? 'Voiding...' : 'Void Appointment'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
