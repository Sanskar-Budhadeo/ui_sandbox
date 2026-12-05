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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { RefreshCw, Percent, DollarSign, AlertCircle } from 'lucide-react';
import { SchedulerAppointment, AppointmentService } from './types';

interface RedoServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  onSuccess: () => void;
}

export const RedoServiceDialog: React.FC<RedoServiceDialogProps> = ({
  open,
  onOpenChange,
  appointment,
  onSuccess,
}) => {
  const [selectedService, setSelectedService] = useState<string>('');
  const [discountType, setDiscountType] = useState<'percentage' | 'absolute'>('percentage');
  const [discountValue, setDiscountValue] = useState<string>('100');
  const [penaltyPrice, setPenaltyPrice] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Rebooked appointments often arrive without their service list — load it from the booking itself.
  const [loadedServices, setLoadedServices] = useState<AppointmentService[]>([]);
  React.useEffect(() => {
    if (!open || !appointment?.id || (appointment.services || []).length) return;
    let cancelled = false;
    (async () => {
      const out: AppointmentService[] = [];
      const { data: rows } = await (supabase as any).from('appointment_services')
        .select('service_name, price').eq('appointment_id', appointment.id);
      (rows || []).forEach((r: any) => r.service_name && out.push({ name: r.service_name, price: Number(r.price) || 0 }));
      const { data: appt } = await (supabase as any).from('appointments')
        .select('procedure_id').eq('id', appointment.id).maybeSingle();
      if (appt?.procedure_id) {
        const { data: proc } = await supabase.from('clinic_procedures')
          .select('procedure_name, base_price').eq('id', appt.procedure_id).maybeSingle();
        if (proc?.procedure_name && !out.some((s) => s.name === proc.procedure_name)) {
          out.unshift({ name: proc.procedure_name, price: Number((proc as any).base_price) || 0 });
        }
      }
      if (!cancelled) setLoadedServices(out);
    })();
    return () => { cancelled = true; };
  }, [open, appointment?.id, appointment?.services]);
  const services = (appointment?.services || []).length ? appointment!.services! : loadedServices;

  const handleSubmit = async () => {
    if (!appointment || !selectedService) {
      toast.error('Please select a service');
      return;
    }

    setLoading(true);
    try {
      const service = services.find(s => s.name === selectedService);
      
      const { error } = await supabase.from('redo_services').insert({
        appointment_id: appointment.id,
        service_name: selectedService,
        discount_type: discountType,
        discount_value: parseFloat(discountValue) || 0,
        penalty_price: penaltyPrice ? parseFloat(penaltyPrice) : null,
        reason: reason || null,
      });

      if (error) throw error;

      // Log the action
      await supabase.from('appointment_logs').insert({
        appointment_id: appointment.id,
        action: 'redo_service',
        action_details: `Marked as redo: ${selectedService} with ${discountValue}${discountType === 'percentage' ? '%' : ''} discount`,
      });

      toast.success('Service marked as redo');
      onOpenChange(false);
      onSuccess();
      
      // Reset form
      setSelectedService('');
      setDiscountType('percentage');
      setDiscountValue('100');
      setPenaltyPrice('');
      setReason('');
    } catch (error) {
      console.error('Error marking redo service:', error);
      toast.error('Failed to mark service as redo');
    } finally {
      setLoading(false);
    }
  };

  if (!appointment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-primary" />
            Redo Service
          </DialogTitle>
          <DialogDescription>
            Mark a service as redo for {appointment.patientName}. This will process a commission reversal for the original provider.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Service Selection */}
          <div className="space-y-2">
            <Label htmlFor="service">Service *</Label>
            <Select value={selectedService} onValueChange={setSelectedService}>
              <SelectTrigger id="service">
                <SelectValue placeholder="Select service to redo..." />
              </SelectTrigger>
              <SelectContent>
                {services.map((service, idx) => (
                  <SelectItem key={idx} value={service.name}>
                    {service.name} — ₹{service.price?.toFixed(2) || '0.00'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Discount Type */}
          <div className="space-y-2">
            <Label>Discount for Redo</Label>
            <RadioGroup
              value={discountType}
              onValueChange={(v) => setDiscountType(v as 'percentage' | 'absolute')}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="percentage" id="percentage" />
                <Label htmlFor="percentage" className="flex items-center gap-1 cursor-pointer">
                  <Percent className="h-4 w-4" />
                  Percentage
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="absolute" id="absolute" />
                <Label htmlFor="absolute" className="flex items-center gap-1 cursor-pointer">
                  <DollarSign className="h-4 w-4" />
                  Absolute
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Discount Value */}
          <div className="space-y-2">
            <Label htmlFor="discount-value">
              Discount {discountType === 'percentage' ? '(%)' : '(₹)'}
            </Label>
            <Input
              id="discount-value"
              type="number"
              min="0"
              max={discountType === 'percentage' ? '100' : undefined}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={discountType === 'percentage' ? '0-100' : 'Amount'}
            />
          </div>

          {/* Penalty Price (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="penalty-price">
              Price for Penalty Calculation (Optional)
            </Label>
            <Input
              id="penalty-price"
              type="number"
              min="0"
              value={penaltyPrice}
              onChange={(e) => setPenaltyPrice(e.target.value)}
              placeholder="Additional amount for commission reversal"
            />
            <p className="text-xs text-muted-foreground">
              This determines the additional amount for the initial provider's commission reversal.
            </p>
          </div>

          {/* Reason */}
          <div className="space-y-2">
            <Label htmlFor="reason">Reason (Optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this service being redone?"
              rows={2}
            />
          </div>

          {/* Info Box */}
          <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5" />
            <p className="text-sm text-blue-800">
              An appointment can be marked as redo any number of times. However, commission reversal only happens once.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!selectedService || loading}>
            {loading ? 'Processing...' : 'Mark as Redo'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
