import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { toast } from 'sonner';

export function DoctorBranchOverlapControl({ clinicId }: { clinicId: string }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['doctor-branch-overlap', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase.from('clinics')
        .select('allow_doctor_branch_overlap').eq('id', clinicId).single();
      if (error) throw error;
      return data.allow_doctor_branch_overlap;
    },
  });
  const change = async (enabled: boolean) => {
    setSaving(true);
    try {
      const { error } = await supabase.from('clinics')
        .update({ allow_doctor_branch_overlap: enabled }).eq('id', clinicId).select('id').single();
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['doctor-branch-overlap', clinicId] });
      await queryClient.invalidateQueries({ queryKey: ['branch-doctor-overlap'] });
      toast.success(enabled ? 'Simultaneous doctor branch availability enabled' : 'Simultaneous doctor branch availability disabled');
    } catch { toast.error('Could not save doctor branch availability'); }
    finally { setSaving(false); }
  };
  return <section className="space-y-2 border-b pb-4">
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor="doctor-branch-overlap">Allow doctor availability and bookings at multiple branches at the same time</Label>
      <Switch id="doctor-branch-overlap" checked={data === true} disabled={saving || isLoading || !!error}
        onCheckedChange={value => void change(value)} />
    </div>
    {error && <div className="flex items-center justify-between gap-2 text-sm text-destructive">
      Could not load doctor branch availability<Button variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
    </div>}
  </section>;
}