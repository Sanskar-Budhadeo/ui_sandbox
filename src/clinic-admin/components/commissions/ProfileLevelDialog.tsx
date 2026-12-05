import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';

export interface LevelFormValues {
  id?: string;
  level_name: string;
  level_number: number;
  commission_percent: number;
  start_amount: number;
  end_amount: number;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Partial<LevelFormValues>;
  saving?: boolean;
  onSubmit: (values: LevelFormValues) => void;
}

export default function ProfileLevelDialog({ open, onOpenChange, initial, saving, onSubmit }: Props) {
  const [form, setForm] = useState<LevelFormValues>({
    level_name: '',
    level_number: 1,
    commission_percent: 0,
    start_amount: 0,
    end_amount: 0,
  });

  useEffect(() => {
    if (open) {
      setForm({
        level_name: initial?.level_name ?? '',
        level_number: initial?.level_number ?? 1,
        commission_percent: initial?.commission_percent ?? 0,
        start_amount: initial?.start_amount ?? 0,
        end_amount: initial?.end_amount ?? 0,
        id: initial?.id,
      });
    }
  }, [open, initial]);

  const valid =
    form.level_name.trim() &&
    form.level_number > 0 &&
    form.commission_percent >= 0 &&
    form.end_amount > form.start_amount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial?.id ? 'Edit Level' : 'Add Level'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Level Name</Label>
            <Input
              placeholder="e.g. Level 1"
              value={form.level_name}
              onChange={(e) => setForm((f) => ({ ...f, level_name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Level Number</Label>
              <Input
                type="number"
                min={1}
                value={form.level_number}
                onChange={(e) => setForm((f) => ({ ...f, level_number: Number(e.target.value) }))}
              />
            </div>
            <div>
              <Label>Commission %</Label>
              <Input
                type="number"
                step="0.01"
                value={form.commission_percent}
                onChange={(e) => setForm((f) => ({ ...f, commission_percent: Number(e.target.value) }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Start Amount (₹)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.start_amount}
                onChange={(e) => setForm((f) => ({ ...f, start_amount: Number(e.target.value) }))}
              />
            </div>
            <div>
              <Label>End Amount (₹)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.end_amount}
                onChange={(e) => setForm((f) => ({ ...f, end_amount: Number(e.target.value) }))}
              />
            </div>
          </div>
          {form.end_amount <= form.start_amount && (
            <p className="text-xs text-destructive">End amount must be greater than start amount.</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => onSubmit(form)} disabled={!valid || saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
