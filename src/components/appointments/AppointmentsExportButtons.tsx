import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState } from 'react';
import { format, startOfDay, endOfDay } from 'date-fns';
import { Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { exportRows } from '@/components/common/ExportButtons';
import { toast } from 'sonner';

interface Props {
  clinicId: string;
  branchId?: string;
  from: Date;
  to?: Date;
}

/** Downloads the appointments in the visible date (or range) as CSV or Excel. */
export function AppointmentsExportButtons({ clinicId, branchId, from, to }: Props) {
  const [busy, setBusy] = useState(false);

  const run = async (type: 'csv' | 'xlsx') => {
    setBusy(true);
    try {
      let q = supabase
        .from('appointments')
        .select('appointment_date, duration_minutes, status, appointment_type, payment_status, notes, patient_id, doctor_id, therapist_id, branch_id')
        .eq('clinic_id', clinicId)
        .gte('appointment_date', startOfDay(from).toISOString())
        .lte('appointment_date', endOfDay(to || from).toISOString())
        .order('appointment_date')
        ;
      if (branchId && branchId !== 'all') q = q.eq('branch_id', branchId);
      const { data, error } = await fetchAllRows(q);
      if (error) throw error;
      const rows = (data || []) as any[];
      const ids = Array.from(new Set(rows.flatMap((r) => [r.patient_id, r.doctor_id, r.therapist_id]).filter(Boolean)));
      const names = new Map<string, { name: string; phone: string }>();
      for (let i = 0; i < ids.length; i += 300) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name, phone').in('id', ids.slice(i, i + 300));
        (profs || []).forEach((p: any) => names.set(p.id, { name: p.full_name || '', phone: p.phone || '' }));
      }
      if (!rows.length) { toast.info('No appointments in this period'); return; }
      exportRows(rows.map((r) => ({
        Date: format(new Date(r.appointment_date), 'yyyy-MM-dd'),
        Time: format(new Date(r.appointment_date), 'h:mm a'),
        'Duration (min)': r.duration_minutes || '',
        Patient: names.get(r.patient_id)?.name || '',
        Phone: names.get(r.patient_id)?.phone || '',
        Doctor: names.get(r.doctor_id)?.name || '',
        Therapist: names.get(r.therapist_id)?.name || '',
        Type: r.appointment_type || '',
        Status: r.status || '',
        Payment: r.payment_status || '',
        Notes: r.notes || '',
      })), 'Appointments', type);
    } catch (e: any) {
      toast.error('Download failed: ' + (e?.message || 'unknown error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" className="h-8 px-2 rounded-full" disabled={busy}>
          <Download className="h-4 w-4 mr-1" /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-popup">
        <DropdownMenuItem onClick={() => run('xlsx')}>Excel (.xlsx)</DropdownMenuItem>
        <DropdownMenuItem onClick={() => run('csv')}>CSV (.csv)</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
