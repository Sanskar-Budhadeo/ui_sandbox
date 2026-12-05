import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Zap } from 'lucide-react';

interface LogShotsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resourceId: string;
  resourceName: string;
  totalCapacity?: number | null;
  currentUsed?: number;
  onSuccess?: () => void;
}

export const LogShotsDialog: React.FC<LogShotsDialogProps> = ({
  open,
  onOpenChange,
  resourceId,
  resourceName,
  totalCapacity,
  currentUsed = 0,
  onSuccess,
}) => {
  const [shots, setShots] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const remaining = totalCapacity ? totalCapacity - currentUsed : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const shotCount = parseInt(shots);
    if (!shotCount || shotCount <= 0) {
      toast.error('Enter a valid shot count');
      return;
    }
    if (remaining !== null && shotCount > remaining) {
      toast.error(`Only ${remaining} shots remaining`);
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('equipment_shot_logs').insert({
        resource_id: resourceId,
        shots_used: shotCount,
        logged_by: user?.id || null,
        notes: notes.trim() || null,
      });
      if (error) throw error;
      toast.success(`${shotCount} shots logged for ${resourceName}`);
      setShots('');
      setNotes('');
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      console.error(err);
      toast.error('Failed to log shots');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-scoring-average" />
            Log Shots — {resourceName}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {totalCapacity && (
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Remaining</span>
              <span className={`font-bold ${remaining !== null && remaining < (totalCapacity * 0.1) ? 'text-scoring-poor' : 'text-foreground'}`}>
                {remaining?.toLocaleString()} / {totalCapacity.toLocaleString()}
              </span>
            </div>
          )}
          <div className="space-y-2">
            <Label>Shots Used</Label>
            <Input
              type="number"
              placeholder="e.g., 150"
              value={shots}
              onChange={(e) => setShots(e.target.value)}
              min="1"
              max={remaining ?? undefined}
              required
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="e.g., Session with patient, cartridge #3"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Log Shots
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
