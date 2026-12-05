import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Loader2, ArrowRightLeft } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { loadStaffTransferHistory } from '@/lib/auditedQueries';

interface Props {
  staff: any | null;
  clinicId: string | null;
  onClose: () => void;
}

export function StaffTransferDialog({ staff, clinicId, onClose }: Props) {
  const qc = useQueryClient();
  const [toBranchId, setToBranchId] = useState<string>('');
  const [effectiveDate, setEffectiveDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [reason, setReason] = useState('');

  const branchesQuery = useQuery({
    queryKey: ['clinic-branches', clinicId],
    enabled: !!clinicId && !!staff,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const historyQuery = useQuery({
    queryKey: ['staff-transfer-history', staff?.id, clinicId],
    enabled: !!staff && !!clinicId,
    queryFn: () => loadStaffTransferHistory(clinicId || '', staff?.id || ''),
  });

  const transferMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !staff || !toBranchId) throw new Error('Missing fields');
      if (toBranchId === staff.branch_id) throw new Error('Target branch is the same as current');
      const { data: u } = await supabase.auth.getUser();
      const performed_by = u.user?.id;
      if (!performed_by) throw new Error('Not authenticated');

      const { error: updErr } = await supabase
        .from('branch_staff')
        .update({ branch_id: toBranchId })
        .eq('id', staff.id).eq('clinic_id', clinicId);
      if (updErr) throw updErr;

      const { error: logErr } = await supabase.from('staff_transfer_log').insert({
        clinic_id: clinicId,
        staff_id: staff.id,
        staff_user_id: staff.user_id,
        from_branch_id: staff.branch_id,
        to_branch_id: toBranchId,
        effective_date: effectiveDate,
        reason: reason || null,
        performed_by,
      });
      if (logErr) throw logErr;
    },
    onSuccess: () => {
      toast.success('Staff transferred');
      qc.invalidateQueries({ queryKey: ['unified-staff'] });
      qc.invalidateQueries({ queryKey: ['hr-staff'] });
      qc.invalidateQueries({ queryKey: ['staff-transfer-history', staff?.id] });
      onClose();
    },
    onError: (e: any) => toast.error(e.message || 'Transfer failed'),
  });

  if (!staff) return null;
  const branches = branchesQuery.data || [];

  return (
    <Dialog open={!!staff} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" /> Transfer Staff
          </DialogTitle>
          <DialogDescription>
            Move <strong>{staff.full_name}</strong> to a different branch within this clinic.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded border bg-muted/40 p-3 text-xs space-y-1">
            <div><strong>Current branch:</strong> {staff.branch?.branch_name || branches.find((b) => b.id === staff.branch_id)?.branch_name || '—'}</div>
            <div><strong>Role:</strong> {staff.staff_role}</div>
          </div>

          <div className="space-y-1.5">
            <Label>Transfer to branch *</Label>
            <Select value={toBranchId} onValueChange={setToBranchId}>
              <SelectTrigger><SelectValue placeholder="Select destination branch" /></SelectTrigger>
              <SelectContent>
                {branches.filter((b) => b.id !== staff.branch_id).map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Effective date</Label>
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Reason / Notes</Label>
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" />
          </div>

          {historyQuery.isError && <p role="alert" className="text-destructive text-sm">Unable to load transfer history.</p>}
          {(historyQuery.data || []).length > 0 && (
            <div>
              <Label className="text-xs">Recent transfer history</Label>
              <div className="mt-1 max-h-40 overflow-y-auto space-y-1">
                {(historyQuery.data || []).map((h: any) => (
                  <div key={h.id} className="text-xs flex items-center justify-between border rounded px-2 py-1">
                    <span>{format(new Date(h.created_at), 'dd MMM yyyy')}</span>
                    <span className="text-muted-foreground">→ {h.to_branch?.branch_name || 'Branch'}</span>
                    {h.reason && <Badge variant="outline" className="text-[10px]">{h.reason.slice(0, 20)}</Badge>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!toBranchId || transferMutation.isPending} onClick={() => transferMutation.mutate()}>
            {transferMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Confirm transfer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
