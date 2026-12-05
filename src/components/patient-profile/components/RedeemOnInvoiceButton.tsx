import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { PatientInvoiceCreator } from '@/components/billing/PatientInvoiceCreator';
import { useClinic } from '@/hooks/useClinic';

interface Props {
  patientId: string;
  appointmentId?: string | null;
  label?: string;
  size?: 'sm' | 'default';
  variant?: 'default' | 'outline' | 'secondary';
}

/** Opens a new invoice for the patient with wallet, voucher, gift card, coupon and points redemption available. */
export const RedeemOnInvoiceButton: React.FC<Props> = ({
  patientId, appointmentId, label = 'Redeem on invoice', size = 'sm', variant = 'outline',
}) => {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { clinic } = useClinic() as any;

  const { data: name } = useQuery({
    queryKey: ['redeem-patient-name', patientId],
    enabled: open,
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('full_name').eq('id', patientId).maybeSingle();
      return (data as any)?.full_name || 'Patient';
    },
  });

  return (
    <>
      <Button size={size} variant={variant} className="gap-1.5" onClick={() => setOpen(true)}>
        <Receipt className="h-4 w-4" /> {label}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col min-h-0 overflow-y-auto">
          <SheetHeader>
            <SheetTitle>New invoice — redeem balance</SheetTitle>
          </SheetHeader>
          <p className="text-xs text-muted-foreground">
            Add the services or products, then switch on wallet, voucher, gift card, coupon or points below the total.
          </p>
          {open && clinic?.id ? (
            <PatientInvoiceCreator
              patientId={patientId}
              patientName={name || 'Patient'}
              clinicId={clinic.id}
              appointmentId={appointmentId || undefined}
              onInvoiceCreated={() => {
                toast.success('Invoice created and balance redeemed');
                setOpen(false);
                qc.invalidateQueries();
              }}
              onCancel={() => setOpen(false)}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Loading clinic…</p>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
};

export default RedeemOnInvoiceButton;
