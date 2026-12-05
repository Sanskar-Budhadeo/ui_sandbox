import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { ResolvedStep } from '@/hooks/useVisitWorkflow';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  missing: ResolvedStep[];
  onConfirmed: () => void;
}

const ForceCompleteDialog: React.FC<Props> = ({ open, onOpenChange, appointmentId, missing, onConfirmed }) => {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (reason.trim().length < 10) {
      toast.error('Please provide a reason (min 10 chars)');
      return;
    }
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      await (supabase as any).from('appointment_logs').insert({
        appointment_id: appointmentId,
        action: 'force_complete',
        action_details: { missing: missing.map(m => m.key) },
        override_reason: reason.trim(),
        performed_by: auth.user?.id || null,
      });
      onConfirmed();
      onOpenChange(false);
      setReason('');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to log override');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-scoring-poor" /> Force complete visit
          </DialogTitle>
          <DialogDescription>
            Required steps are missing. Provide a written reason — this is logged for audit.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <ul className="text-sm space-y-1 rounded-md border border-scoring-poor/30 bg-scoring-poor/5 p-2">
            {missing.map(m => <li key={m.key + m.order}>• {m.label}</li>)}
          </ul>
          <Textarea
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Reason for completing without the required steps…"
            rows={4}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="destructive" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Force complete'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ForceCompleteDialog;
