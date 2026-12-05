import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface LoyaltyLevel {
  id?: string;
  clinic_id: string;
  segment_id: string;
  level_name: string;
  priority: number;
  benefit_discount_enabled: boolean;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  benefit_points_enabled: boolean;
  points_percent: number;
  points_value: number;
  point_expiry_days: number;
  max_inactive_days: number;
  is_active: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clinicId: string;
  segments: { id: string; name: string }[];
  initial?: LoyaltyLevel | null;
  onSaved: () => void;
}

const empty = (clinicId: string): LoyaltyLevel => ({
  clinic_id: clinicId,
  segment_id: '',
  level_name: '',
  priority: 1,
  benefit_discount_enabled: true,
  discount_type: 'percent',
  discount_value: 5,
  benefit_points_enabled: false,
  points_percent: 0,
  points_value: 0,
  point_expiry_days: 365,
  max_inactive_days: 180,
  is_active: true,
});

export default function LoyaltyLevelDialog({ open, onOpenChange, clinicId, segments, initial, onSaved }: Props) {
  const [form, setForm] = useState<LoyaltyLevel>(empty(clinicId));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setForm(initial ? { ...initial } : empty(clinicId));
  }, [open, initial, clinicId]);

  const set = <K extends keyof LoyaltyLevel>(k: K, v: LoyaltyLevel[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!form.level_name.trim()) return toast.error('Enter a level name');
    if (!form.segment_id) return toast.error('Select a segment');
    if (!form.benefit_discount_enabled && !form.benefit_points_enabled) {
      return toast.error('Enable at least one benefit (Discount or Points)');
    }
    setSaving(true);
    try {
      const payload: any = { ...form };
      delete payload.id;
      const query = initial?.id
        ? supabase.from('loyalty_levels' as any).update(payload).eq('id', initial.id)
        : supabase.from('loyalty_levels' as any).insert(payload);
      const { error } = await query;
      if (error) throw error;
      toast.success(initial?.id ? 'Level updated' : 'Level saved');
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || 'Failed to save level');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial?.id ? 'Edit Loyalty Level' : 'Add Loyalty Level'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Segment *</Label>
              <Select value={form.segment_id} onValueChange={(v) => set('segment_id', v)}>
                <SelectTrigger><SelectValue placeholder="Choose segment" /></SelectTrigger>
                <SelectContent>
                  {segments.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Level Name *</Label>
              <Input value={form.level_name} onChange={(e) => set('level_name', e.target.value)} placeholder="Loyalty L1" />
            </div>
            <div>
              <Label>Priority</Label>
              <Input type="number" value={form.priority} onChange={(e) => set('priority', Number(e.target.value) || 0)} />
              <p className="text-xs text-muted-foreground mt-1">Higher = better tier</p>
            </div>
            <div>
              <Label>Max Inactive Days</Label>
              <Input type="number" value={form.max_inactive_days} onChange={(e) => set('max_inactive_days', Number(e.target.value) || 0)} />
            </div>
          </div>

          {/* Discount benefit */}
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Checkbox checked={form.benefit_discount_enabled} onCheckedChange={(v) => set('benefit_discount_enabled', !!v)} id="bd" />
              <Label htmlFor="bd" className="cursor-pointer">Discount Benefit</Label>
            </div>
            {form.benefit_discount_enabled && (
              <div className="grid grid-cols-2 gap-3 pl-6">
                <div>
                  <Label>Discount Type</Label>
                  <Select value={form.discount_type} onValueChange={(v: any) => set('discount_type', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percent (%)</SelectItem>
                      <SelectItem value="flat">Flat (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Value</Label>
                  <Input type="number" step="0.01" value={form.discount_value} onChange={(e) => set('discount_value', Number(e.target.value) || 0)} />
                </div>
              </div>
            )}
          </div>

          {/* Points benefit */}
          <div className="rounded-lg border p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Checkbox checked={form.benefit_points_enabled} onCheckedChange={(v) => set('benefit_points_enabled', !!v)} id="bp" />
              <Label htmlFor="bp" className="cursor-pointer">Points Benefit</Label>
            </div>
            {form.benefit_points_enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pl-6">
                <div>
                  <Label>Points %</Label>
                  <Input type="number" step="0.01" value={form.points_percent} onChange={(e) => set('points_percent', Number(e.target.value) || 0)} />
                </div>
                <div>
                  <Label>Point Value (₹)</Label>
                  <Input type="number" step="0.0001" value={form.points_value} onChange={(e) => set('points_value', Number(e.target.value) || 0)} />
                </div>
                <div>
                  <Label>Expiry (days)</Label>
                  <Input type="number" value={form.point_expiry_days} onChange={(e) => set('point_expiry_days', Number(e.target.value) || 0)} />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Label>Active</Label>
            <Switch checked={form.is_active} onCheckedChange={(v) => set('is_active', v)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save Level'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
