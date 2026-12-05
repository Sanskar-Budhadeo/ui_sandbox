import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function BookingComplaintField({ clinicId, value, onChange }: { clinicId?: string | null; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const { data = [] } = useQuery({
    queryKey: ['booking-complaints', clinicId], enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase.from('intake_form_templates').select('complaint_names').eq('clinic_id', clinicId).eq('is_active', true);
      if (error) throw error;
      return [...new Set((data ?? []).flatMap(f => f.complaint_names ?? []))].sort();
    },
  });
  return <div className="space-y-1.5">
    <Label htmlFor={id}>Complaint (optional)</Label>
    <Input id={id} list={`${id}-options`} value={value} maxLength={120} onChange={e => onChange(e.target.value)} placeholder="Select or enter complaint" />
    <datalist id={`${id}-options`}>{data.map(name => <option key={name} value={name} />)}</datalist>
  </div>;
}