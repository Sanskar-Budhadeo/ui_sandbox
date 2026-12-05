import { useClinic } from '@/hooks/useClinic';
/**
 * SeparateBillDialog — when a patient has multiple appointments on the same
 * day, lets staff split them into a separate invoice (instead of one combined
 * Group Bill). Lists sibling same-day same-patient appointments with checkboxes;
 * caller receives the selected appointment IDs to bill independently.
 */
import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Receipt, Info } from 'lucide-react';
import { format } from 'date-fns';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName?: string;
  appointmentDate: string; // ISO date or timestamp — used to derive the day
  currentAppointmentId: string;
  onConfirm: (selectedAppointmentIds: string[]) => void;
}

export const SeparateBillDialog: React.FC<Props> = ({
  open, onOpenChange, patientId, patientName, appointmentDate, currentAppointmentId, onConfirm,
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const dayKey = useMemo(() => format(new Date(appointmentDate), 'yyyy-MM-dd'), [appointmentDate]);
  const [selected, setSelected] = useState<Set<string>>(new Set([currentAppointmentId]));

  const { data: siblings = [], isLoading } = useQuery({
    queryKey: ['same-day-appointments', patientId, dayKey, clinicId, currentAppointmentId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: owner, error: ownerError } = await supabase.from('appointments').select('id').eq('id', currentAppointmentId).eq('patient_id', patientId).eq('clinic_id', clinicId).maybeSingle();
      if (ownerError) throw ownerError;
      if (!owner) return [];
      const start = `${dayKey}T00:00:00.000Z`;
      const end = `${dayKey}T23:59:59.999Z`;
      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id, appointment_date, status, payment_status,
          appointment_services (
            id, service_name, total_price
          )
        `)
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .gte('appointment_date', start)
        .lte('appointment_date', end)
        .order('appointment_date', { ascending: true });
      if (error) throw error;
      return (data || []) as any[];
    },
    enabled: open && !!patientId && !!clinicId,
  });

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleConfirm = () => {
    onConfirm(Array.from(selected).filter(id => siblings.some(row => row.id === id)));
    onOpenChange(false);
  };

  const canConfirm = selected.size >= 1 && selected.size < siblings.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Separate Bill
          </DialogTitle>
          <DialogDescription>
            Pick appointments for {patientName || 'this patient'} on {dayKey} that should be billed on a separate invoice.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : siblings.length < 2 ? (
          <div className="flex items-start gap-2 p-3 rounded-md bg-muted/40 border text-sm">
            <Info className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            <span>Separate Bill needs at least 2 appointments for the same patient on the same day.</span>
          </div>
        ) : (
          <ul className="space-y-2 max-h-[50vh] overflow-y-auto">
            {siblings.map((appt: any) => {
              const services = appt.appointment_services || [];
              const total = services.reduce((s: number, x: any) => s + Number(x.total_price || 0), 0);
              return (
                <li
                  key={appt.id}
                  className="flex items-start gap-3 p-3 rounded-md border border-border bg-card hover:bg-muted/30 cursor-pointer"
                  onClick={() => toggle(appt.id)}
                >
                  <Checkbox checked={selected.has(appt.id)} onCheckedChange={() => toggle(appt.id)} className="mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {format(new Date(appt.appointment_date), 'h:mm a')}
                      </span>
                      <span className="text-sm font-semibold">₹{total.toFixed(0)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {services.length === 0
                        ? 'No services'
                        : services.map((s: any) => s.service_name).join(', ')}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Status: {appt.status} • Payment: {appt.payment_status || 'pending'}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!canConfirm}>
            Bill Selected Separately ({selected.size})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SeparateBillDialog;
