import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Building2 } from 'lucide-react';
import { toast } from 'sonner';

/** Choose whether a service is offered at every branch or only selected ones. */
export function BranchAvailabilityEditor({ procedureId, clinicId, branches }: {
  procedureId: string; clinicId: string; branches: { id: string; branch_name: string }[];
}) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['procedure-branch-availability', procedureId],
    queryFn: async () => {
      const [{ data: proc }, { data: rows }] = await Promise.all([
        supabase.from('clinic_procedures').select('branch_availability_mode').eq('id', procedureId).maybeSingle(),
        (supabase as any).from('clinic_procedure_branches').select('branch_id').eq('procedure_id', procedureId).eq('is_active', true),
      ]);
      return { mode: ((proc as any)?.branch_availability_mode || 'all_branches') as string, ids: (rows || []).map((r: any) => r.branch_id as string) };
    },
  });
  const [mode, setMode] = useState('all_branches');
  const [ids, setIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) { setMode(data.mode); setIds(data.ids); } }, [data]);

  const save = async () => {
    if (mode === 'selected_branches' && ids.length === 0) { toast.error('Pick at least one branch'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('clinic_procedures').update({ branch_availability_mode: mode } as any).eq('id', procedureId);
      if (error) throw error;
      const t = (supabase as any).from('clinic_procedure_branches');
      await (supabase as any).from('clinic_procedure_branches').delete().eq('procedure_id', procedureId);
      if (mode === 'selected_branches') {
        const { error: e2 } = await t.insert(ids.map((b) => ({ clinic_id: clinicId, procedure_id: procedureId, branch_id: b })));
        if (e2) throw e2;
      }
      toast.success('Branch availability saved');
      qc.invalidateQueries({ queryKey: ['procedure-branch-availability', procedureId] });
    } catch (e: any) { toast.error(e.message || 'Could not save'); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-semibold">Offered at</span>
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant={mode === 'all_branches' ? 'default' : 'outline'} onClick={() => setMode('all_branches')}>All branches</Button>
        <Button type="button" size="sm" variant={mode === 'selected_branches' ? 'default' : 'outline'} onClick={() => setMode('selected_branches')}>Selected branches only</Button>
      </div>
      {mode === 'selected_branches' && (
        <div className="grid grid-cols-2 gap-2">
          {branches.map((b) => (
            <label key={b.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={ids.includes(b.id)} onCheckedChange={(c) => setIds(c ? [...ids, b.id] : ids.filter((x) => x !== b.id))} />
              {b.branch_name}
            </label>
          ))}
        </div>
      )}
      <Button type="button" size="sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save availability'}</Button>
    </div>
  );
}
