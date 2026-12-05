import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Check, X, Loader2 } from 'lucide-react';

/** Clinic admin queue: medicines added by doctors/staff wait here until approved for all or chosen branches. */
export const PendingMedicationReview: React.FC<{ clinicId: string }> = ({ clinicId }) => {
  const qc = useQueryClient();
  const [reviewing, setReviewing] = useState<{ id: string; name: string } | null>(null);
  const [allBranches, setAllBranches] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const { data: pending = [] } = useQuery({
    queryKey: ['medications', 'pending', clinicId],
    queryFn: async () => {
      const { data, error } = await (supabase.from('medications') as any)
        .select('id, name, generic_name, category, created_at')
        .eq('clinic_id', clinicId).eq('approval_status', 'pending').eq('is_active', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as { id: string; name: string; generic_name?: string; category?: string }[];
    },
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['clinic-branches-lite', clinicId],
    queryFn: async () => {
      const { data } = await supabase.from('clinic_branches').select('id, name:branch_name').eq('clinic_id', clinicId).order('branch_name');
      return (data ?? []) as unknown as { id: string; name: string }[];
    },
  });

  const review = async (id: string, approve: boolean) => {
    if (approve && !allBranches && picked.length === 0) { toast.error('Pick at least one branch'); return; }
    setBusy(true);
    const { error } = await (supabase.rpc as any)('review_clinic_medication', {
      p_medication_id: id, p_approve: approve, p_branch_ids: approve && !allBranches ? picked : null,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(approve ? 'Medicine approved and added to stock list' : 'Medicine rejected');
    setReviewing(null);
    qc.invalidateQueries({ queryKey: ['medications'] });
    qc.invalidateQueries({ queryKey: ['inventory'] });
  };

  if (pending.length === 0) return null;

  return (
    <div className="mb-4 rounded-2xl border border-border bg-muted/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm font-semibold">Waiting for your review</span>
        <Badge variant="secondary">{pending.length}</Badge>
      </div>
      <div className="space-y-2">
        {pending.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-2 rounded-md bg-background p-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{m.name}</div>
              <div className="truncate text-xs text-muted-foreground">{[m.generic_name, m.category].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" onClick={() => { setReviewing(m); setAllBranches(true); setPicked([]); }}>
                <Check className="mr-1 h-4 w-4" />Approve
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => review(m.id, false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!reviewing} onOpenChange={(o) => !o && setReviewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Approve {reviewing?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <Checkbox checked={allBranches} onCheckedChange={(v) => setAllBranches(!!v)} />
              <span className="text-sm">All branches</span>
            </label>
            {!allBranches && (
              <div className="space-y-2 pl-6">
                {branches.map((b) => (
                  <label key={b.id} className="flex items-center gap-2">
                    <Checkbox checked={picked.includes(b.id)}
                      onCheckedChange={(v) => setPicked((p) => v ? [...p, b.id] : p.filter((x) => x !== b.id))} />
                    <Label className="font-normal">{b.name}</Label>
                  </label>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">Approving also adds this medicine to the stock list (starting at 0 stock).</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewing(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => reviewing && review(reviewing.id, true)}>
              {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
